import "./compat/message_channel"; // polyfill needed by HeuristicPlayerAgent
import { AbortController, AbortSignal } from "./compat/abort_controller";
import {
    Button,
    Callable,
    InputEvent,
    InputEventMouseButton, int64,
    Label,
    MouseButton,
    Node,
    Node3D,
    PackedScene,
    ResourceLoader, Time, Timer,
    Variant,
    Vector2,
    Vector3
} from "godot";
import { Export } from "godot.annotations";
import {
    EngineOptions,
    GameState, HeuristicDifficulty,
    HeuristicPlayerAgent,
    HumanInteraction,
    HumanPlayerAgent,
    Move,
    Piece,
    PieceOwner,
    PieceType,
    Place,
    PlayerAgent,
    RandomPlayerAgent,
    RerollDecision,
    RuleEvent,
    RuleEventKind,
    RulesEngine,
    TurnPhase,
    WinReason
} from "sahkku";
import D4 from "./D4";
import Settings, {Difficulty, Mode, Model} from "./settings";
import RandomSource from "./random_source";
import Figure from "./figure";
import Marker from "./marker";
import AudioPlayer from "./audio_player";
import { workerSearch } from "./worker_search";

export default class Game extends Node3D implements HumanInteraction {
	@Export(Variant.Type.TYPE_VECTOR2)
	boardScalar: Vector2 = new Vector2(1.0, 1.0);

	audioPlayer!: AudioPlayer;
	stateText!: Label;
	rollButton!: Button;
	dice!: D4[];
	highlights!: Node3D[];
	p1CaptureMark!: Node3D;
	p2CaptureMark!: Node3D;
    botTimer!: Timer;

	markers!: Marker[];
	pieces!: Figure[];
	randomSource!: RandomSource;
	rulesEngine!: RulesEngine;
	gameState!: GameState;

	throws_in_progress: number = 0;
	selected_piece: Piece | null = null;
    selected_move: Move | null = null;
	p1_captures: number = 0;
	p2_captures: number = 0;

    abort_controller!: AbortController;

    p1_agent!: PlayerAgent;
    p2_agent!: PlayerAgent;

    botSpeed: number = 1000; // msec

    decide_time: int64 = 0;
    decide_callback: (() => void) | undefined;

    reroll_resolve: ((value: RerollDecision | PromiseLike<RerollDecision>) => void) | undefined;
    reroll_reject: ((reason?: unknown) => void) | undefined;
    move_resolve: ((value: Move | PromiseLike<Move>) => void) | undefined;
    move_reject: ((reason?: unknown) => void) | undefined;

	override _ready(): void {
		this.audioPlayer = this.get_node("AudioPlayer") as AudioPlayer;
		this.stateText = this.get_node("%StateText") as Label;
		this.rollButton = this.get_node("%RollButton") as Button;
		this.dice = [
			this.get_node("Die1") as D4,
			this.get_node("Die2") as D4,
			this.get_node("Die3") as D4
		]
		this.highlights = [
			this.get_node("DieHighlight1") as Node3D,
			this.get_node("DieHighlight2") as Node3D,
			this.get_node("DieHighlight3") as Node3D
		]
		this.p1CaptureMark = this.get_node("P1Captures") as Node3D;
		this.p2CaptureMark = this.get_node("P2Captures") as Node3D;
        this.botTimer = this.get_node("BotTimer") as Timer;

		const ruleSet = Settings.instance.ruleSet;
		this.markers = new Array(ruleSet.board.width * ruleSet.board.height);
		this.pieces = new Array(ruleSet.board.width * 2 + 3);
		this.randomSource = new RandomSource(ruleSet.dice.faces.length);

		this.rulesEngine = new RulesEngine(ruleSet);

		// Currently always start with player 1
		const engineOptions = new EngineOptions(
			PieceOwner.P1, Settings.instance.evenOdds, false);
		this.gameState = this.rulesEngine.initGame(
			engineOptions, this.randomSource);

        this.abort_controller = new AbortController();

        switch (Settings.instance.mode) {
            case Mode.Solo:
                this.p1_agent = new HumanPlayerAgent(PieceOwner.P1, null, this);
                let heuristic_difficulty: HeuristicDifficulty | undefined;
                switch (Settings.instance.difficulty) {
                    case Difficulty.Easy:
                        heuristic_difficulty = "easy";
                        break;
                    case Difficulty.Medium:
                        heuristic_difficulty = "medium";
                        break;
                    case Difficulty.Hard:
                        heuristic_difficulty = "hard";
                        break;
                }
                if (heuristic_difficulty !== undefined) {
                    this.p2_agent = new HeuristicPlayerAgent(PieceOwner.P2, null, this.rulesEngine, {
                        difficulty: heuristic_difficulty,
                        random: this.randomSource,
                        executor: workerSearch
                    });
                } else {
                    this.p2_agent = new RandomPlayerAgent(PieceOwner.P2, null, this.randomSource);
                }
                break;
            default:
                this.p1_agent = new HumanPlayerAgent(PieceOwner.P1, null, this);
                this.p2_agent = new HumanPlayerAgent(PieceOwner.P2, null, this);
                break;
        }

		this.populateBoard();
        this.startTurn();
	}

    override _exit_tree(): void {
        this.abort_controller.abort();
        this.botTimer.stop();
        if (this.move_reject != null) {
            this.move_reject("AbortError");
        }
        if (this.reroll_reject != null) {
            this.reroll_reject("AbortError");
        }
    }

	GetScaledBoardPosition(x: number, y: number): Vector3 {
		return new Vector3(x * this.boardScalar.x, 0.0, y * this.boardScalar.y);
	}

	ModelToString(model: Model): string {
		return model == Model.Wood ? "Wood" : "Bone";
	}

	populateBoard(): void {
		const p1Model = this.ModelToString(Settings.instance.p1Model);
		const p2Model = this.ModelToString(Settings.instance.p2Model);
		const kingModel = this.ModelToString(Settings.instance.kingModel);

		const soldier1 = ResourceLoader.load(`res://Assets/Prefabs/Soldier${p1Model}1.tscn`) as PackedScene;
		const soldier2 = ResourceLoader.load(`res://Assets/Prefabs/Soldier${p2Model}2.tscn`) as PackedScene;
		const queen1 = ResourceLoader.load(`res://Assets/Prefabs/Queen${p1Model}1.tscn`) as PackedScene;
		const queen2 = ResourceLoader.load(`res://Assets/Prefabs/Queen${p2Model}2.tscn`) as PackedScene;
		const king = ResourceLoader.load(`res://Assets/Prefabs/King${kingModel}.tscn`) as PackedScene;
		const marker = ResourceLoader.load("res://Assets/Prefabs/Marker.tscn") as PackedScene;

		let placeIdx = 0;
		this.gameState.places.forEach((place: Place) => {
			const position = this.GetScaledBoardPosition(place.x, place.y);

			let markerInstance = marker.instantiate() as Marker;
			markerInstance.position = position;
			markerInstance.input_event.connect(Callable.create(this, this._on_marker_input_event).bind(placeIdx));
			this.markers[placeIdx++] = markerInstance;
			this.add_child(markerInstance);

			place.pieces.forEach((piece: Piece) => {
				let instance: Figure;
				switch (piece.type) {
					case PieceType.Soldier:
						instance = (piece.owner == PieceOwner.P2 ? soldier2 : soldier1).instantiate() as Figure;
						break;
					case PieceType.Queen:
						instance = (piece.owner == PieceOwner.P2 ? queen2 : queen1).instantiate() as Figure;
						break;
					case PieceType.King:
						instance = king.instantiate() as Figure;
						break;
					default:
						return;
				}
				instance.piece = piece;
				instance.position = position;
				instance.input_event.connect(Callable.create(this, this._on_piece_input_event).bind(piece.id));
				this.pieces[piece.id] = instance;
				this.add_child(instance);
			});
		});
	}

	updateBoard(): void {
		this.pieces.forEach(piece => {
			piece.alive = false;
		})
		this.gameState.places.forEach((place: Place) => {
			const pieceCount = place.pieces.length;
			const centerOffset = (pieceCount - 1) * 0.5;
			const position = this.GetScaledBoardPosition(place.x, place.y);
			let currentPiece = 0;
			place.pieces.forEach((piece: Piece) => {
				const offset = new Vector3(0, 0, currentPiece - centerOffset);
				let instance = this.pieces[piece.id];
				instance.position = Vector3.ADD(position, offset);
				instance.alive = true;
				currentPiece++;
			});
		});
		this.pieces.forEach(piece => {
			if (!piece.alive && !piece.captured) {
				switch (piece.piece!.owner) {
					case PieceOwner.P1:
						piece.position = Vector3.ADD(this.p2CaptureMark.position,
							new Vector3(this.p2_captures, 0, 0));
						this.p2_captures++;
						break;
					case PieceOwner.P2:
						piece.position = Vector3.ADD(this.p1CaptureMark.position,
							new Vector3(-this.p1_captures, 0, 0));
						this.p1_captures++;
						break;
				}
				piece.captured = true;
			}
		})
	}

	showState(): void {
		if (this.gameState.gameOver) {
			switch (this.gameState.winner) {
				case PieceOwner.P1:
					switch (this.gameState.winReason) {
						case WinReason.OpponentSoldiersExhausted:
							this.stateText.text = "P1_WIN_SOLDIER";
							break;
						case WinReason.QueenCaptured:
							this.stateText.text = "P1_WIN_QUEEN";
							break;
					}
					break;
				case PieceOwner.P2:
					switch (this.gameState.winReason) {
						case WinReason.OpponentSoldiersExhausted:
							this.stateText.text = "P2_WIN_SOLDIER";
							break;
						case WinReason.QueenCaptured:
							this.stateText.text = "P2_WIN_QUEEN";
							break;
					}
					break;
			}
		} else {
			switch (this.gameState.turnPhase) {
				case TurnPhase.P1roll:
					this.stateText.text = "P1_ROLL";
					break;
				case TurnPhase.P1move:
					this.stateText.text = "P1_MOVE";
					break;
				case TurnPhase.P2roll:
					this.stateText.text = "P2_ROLL";
					break;
				case TurnPhase.P2move:
					this.stateText.text = "P2_MOVE";
					break;
			}
		}
	}

    getCurrentAgent(): PlayerAgent | null {
        switch (this.gameState.currentPlayer) {
            case PieceOwner.P1:
                return this.p1_agent;
            case PieceOwner.P2:
                return this.p2_agent;
            default:
                return null;
        }
    }

    isPlayerHuman(): boolean {
        const currentAgent = this.getCurrentAgent();
        return currentAgent instanceof HumanPlayerAgent;
    }

    startDecideTimer(): void {
        this.decide_time = Time.get_ticks_msec();
    }

    completeTimedDecision(callback: () => void): void {
        if (this.isPlayerHuman()) {
            callback();
        } else {
            const left = this.decide_time + this.botSpeed - Time.get_ticks_msec();
            if (left > 0) {
                this.decide_callback = callback;
                this.botTimer.start(left / 1000);
            } else {
                callback();
            }
        }
    }

    _on_bot_timer_timeout(): void {
        const callback = this.decide_callback;
        if (callback === undefined) return;
        this.decide_callback = undefined;
        callback();
    }

	startTurn(): void {
		this.showState();
		for (let die = 0; die < 3; die++) {
			this.highlights[die].visible = false;
		}
		this.rollButton.disabled = false;

        // Currently, human players are expected to explicitly click Roll.
        // (This might change in the future.)
        if (!this.isPlayerHuman()) {
            this.rollDice();
        }
	}

    nextTurn(): void {
        this.rulesEngine.nextPlayerTurn(this.gameState);
        this.startTurn();
    }

    gameOver(): void {
		this.showState();
		for (let die = 0; die < 3; die++) {
			this.highlights[die].visible = false;
		}
	}

	showActiveDie(): void {
		for (let die = 0; die < 3; die++) {
			this.highlights[die].visible = die == this.gameState.currentActiveDie;
		}
	}

	showSelectablePieces(): void {
		this.gameState.places.forEach((place: Place) => {
			place.pieces.forEach((piece: Piece) => {
				this.pieces[piece.id].selectable(piece.isSelectable());
			});
		});
	}

	hideSelectablePieces(): void {
		this.gameState.places.forEach((place: Place) => {
			place.pieces.forEach((piece: Piece) => {
				this.pieces[piece.id].selectable(false);
			});
		});
	}

	deselectPiece(): void {
		if (this.selected_piece == null) return;
		this.pieces[this.selected_piece.id].select(false);
		this.selected_piece.allowedPlaces.forEach((place: number) => {
			this.markers[place].selectable(false);
		});
		this.selected_piece = null;
	}

	selectPiece(piece: Piece | null): void {
		this.deselectPiece();
		if (piece == null || !this.isPlayerHuman()) return;
		this.selected_piece = piece;
		this.pieces[this.selected_piece.id].select(true);
		this.selected_piece.allowedPlaces.forEach((place: number) => {
			this.markers[place].selectable(true);
		});
	}

	selectPlace(place_id: number): void {
		if (this.selected_piece == null) return;

        const move = new Move(this.selected_piece.id, place_id);

        if (this.reroll_resolve != null) {
            this.selected_move = move;
            this.reroll_resolve(RerollDecision.KeepDiceAndProceed);
            return;
        }

        if (this.move_resolve != null) {
            this.move_resolve(move);
            return;
        }
	}

	applyMove(move: Move | null): void {
        this.deselectPiece();
        this.hideSelectablePieces();

        if (move == null) {
            // Bots may return null if there are no legal moves.
            // Although we should have already checked for that,
            // handle it anyway in order to keep the compiler happy.
            this.nextTurn();
            return;
        }

		const events = this.rulesEngine.applyMove(this.gameState, move);
		events.forEach((event: RuleEvent) => {
			switch (event.kind) {
				case RuleEventKind.PieceMoved:
					switch (event.owner) {
						case PieceOwner.P1:
							this.audioPlayer.play_random_sound(
								event.pieceType == PieceType.Soldier ?
									"MuorraGalguOkta" : "MuorraDronnetSamiOkta");
							break;
						case PieceOwner.P2:
							this.audioPlayer.play_random_sound(
								event.pieceType == PieceType.Soldier ?
								"MuorraOlmmaiOkta" : "MuorraDronnetDaccaOkta");
							break;
					}
					break;
				case RuleEventKind.SoldierCaptured:
					this.audioPlayer.play_random_sound("GodditGalgu");
					break;
				case RuleEventKind.KingRecruited:
					this.audioPlayer.play_random_sound("FasketGonagas");
					break;
				case RuleEventKind.GameWon:
					this.audioPlayer.play_sound("Riskut");
					break;
			}
		});

		this.updateBoard();

		if (this.gameState.gameOver) {
			this.gameOver();
		} else if (this.gameState.isRollPhase) {
			this.startTurn();
		} else {
			this.showActiveDie();
			this.showSelectablePieces();
            this.prepareMove();
		}
	}

    prepareMove(): void {
        const currentAgent = this.getCurrentAgent();
        if (currentAgent != null) {
            this.startDecideTimer();
            const legalMoves = this.rulesEngine.getLegalMoves(this.gameState);
            currentAgent.decideMove(this.gameState, legalMoves, this.abort_controller.signal)
                .then((move) => {
                    this.move_resolve = undefined;
                    this.move_reject = undefined;
                    this.completeTimedDecision(() => {
                        this.applyMove(move);
                    })
                })
                .catch((reason) => {
                    this.move_resolve = undefined;
                    this.move_reject = undefined;
                    if (reason == "AbortError") return;
                    // TODO: maybe log other errors
                });
        }
    }

    requestMove(state: GameState, legalMoves: readonly Move[], signal?: AbortSignal): Promise<Move> {
        if (this.selected_move != null) {
            const move = this.selected_move;
            this.selected_move = null;
            return Promise.resolve(move);
        }

        return new Promise<Move>((resolve, reject) => {
            this.move_resolve = resolve;
            this.move_reject = reject;
        });
    }

    rollDice(): void {
        if (this.throws_in_progress > 0 ||
            this.gameState.rerollDecisionMade ||
            this.gameState.gameOver) return;

        this.rollButton.disabled = true;
        this.deselectPiece();
        this.hideSelectablePieces();
        if (this.gameState.isRollPhase) {
            this.dice.forEach((die: D4) => {
                this.throws_in_progress++;
                die.start_throw();
            })
            this.audioPlayer.play_random_sound("BircutGolbma");
        } else {
            this.throws_in_progress++;
            this.dice[0].start_throw();
            this.audioPlayer.play_random_sound("BircutOkta");
        }
    }

	_on_roll_button_pressed(): void {
        if (this.isPlayerHuman()) {
            this.rollDice();
        }
	}

    requestReroll(state: GameState, signal?: AbortSignal): Promise<RerollDecision> {
        return new Promise<RerollDecision>((resolve, reject) => {
            this.reroll_resolve = resolve;
            this.reroll_reject = reject;
        });
    }

    _on_all_throws_complete(): void {
		if (this.gameState.isRollPhase) {
			this.rulesEngine.rollDice(this.gameState, this.randomSource);
		} else {
			this.rulesEngine.rerollFirstDie(this.gameState, this.randomSource);
		}
		for (let die = 0; die < 3; die++) {
			this.dice[die].show_face(this.gameState.dice[die]);
		}
		const canReroll = this.rulesEngine.canReroll(this.gameState);
		if (!this.rulesEngine.evaluateAllowedPlaces(this.gameState)) {
			if (!canReroll) {
				this.nextTurn();
				return;
			}
		}
		this.showState();
		this.showActiveDie();
		this.showSelectablePieces();

        if (canReroll) {
            this.rollButton.disabled = false;
            const currentAgent = this.getCurrentAgent();
            if (currentAgent != null) {
                this.startDecideTimer();
                currentAgent.decideReroll(this.gameState, this.abort_controller.signal)
                    .then((decision) => {
                        this.reroll_resolve = undefined;
                        this.reroll_reject = undefined;
                        switch (decision) {
                            case RerollDecision.RerollActiveDie:
                                this.completeTimedDecision(() => {
                                    this.rollDice();
                                })
                                break;
                            default:
                                this.rollButton.disabled = true;
                                this.gameState.rerollDecisionMade = true;
                                this.prepareMove();
                        }
                    })
                    .catch((reason) => {
                        this.reroll_resolve = undefined;
                        this.reroll_reject = undefined;
                        if (reason == "AbortError") return;
                        // TODO: maybe log other errors
                    });
                return;
            }
        }

        this.prepareMove();
	}

	_on_die_throw_complete(die: D4): void {
		if (this.throws_in_progress > 0) {
			if (--this.throws_in_progress == 0)
			{
				this._on_all_throws_complete();
			}
		}
	}

    _on_close_button_pressed(): void {
		this.get_tree().change_scene_to_file("res://Assets/Scenes/MainMenu.tscn");
	}

	is_click(event: InputEvent): boolean {
		if (event instanceof InputEventMouseButton) {
			const mouseEvent = event as InputEventMouseButton;
			return mouseEvent.pressed && mouseEvent.button_index == MouseButton.MOUSE_BUTTON_LEFT;
		}
		return false;
	}

	_on_piece_input_event(camera: Node, event: InputEvent, event_position: Vector3,
						  normal: Vector3, shape_idx: number, piece_id: number): void {
		if (this.is_click(event)) {
			this.selectPiece(this.pieces[piece_id].piece);
		}
	}

	_on_marker_input_event(camera: Node, event: InputEvent, event_position: Vector3,
						   normal: Vector3, shape_idx: number, place_id: number): void {
		if (this.is_click(event)) {
			this.selectPlace(place_id);
		}
	}
}
