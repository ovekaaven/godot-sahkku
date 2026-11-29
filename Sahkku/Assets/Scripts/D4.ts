import { AnimationPlayer, Node3D, StringName, Signal, Callable, Vector3 } from "godot";
import { ExportSignal } from "godot.annotations";
import { DieFace } from "sahkku";

export default class D4 extends Node3D {

	@ExportSignal()
	declare throw_complete: Signal<(die: D4) => void>;

	override _ready(): void {
		const player = this._start_throw();
		// This moves the mesh to the proper rest position,
		// and makes blend time work on first throw animation
		player.seek(player.current_animation_length, true, true);
		player.animation_finished.connect(
			Callable.create(this, this._on_animation_player_animation_finished),
			0
		)
	}

	_start_throw(): AnimationPlayer {
		const player = this.get_node("AnimationPlayer") as AnimationPlayer;
		const anim_list = player.get_animation_list();
		if (anim_list.size() > 0) {
			player.play(anim_list.get(0));
		}
		return player;
	}

	_on_animation_player_animation_finished(anim_name: StringName): void {
		this.throw_complete.emit(this);
	}

	start_throw(): void {
        this.rotation_degrees = new Vector3(0.0, -180.0, 0.0);
		this._start_throw();
	}

    show_face(face: DieFace): void {
        switch (face) {
            case DieFace.Zero:
                this.rotation_degrees = new Vector3(0.0, -180.0, 180.0);
                break;
            case DieFace.Two:
                this.rotation_degrees = new Vector3(0.0, -180.0, 90.0);
                break;
            case DieFace.Three:
                this.rotation_degrees = new Vector3(0.0, -180.0, 270.0);
                break;
            default:
                this.rotation_degrees = new Vector3(0.0, -180.0, 0.0);
                break;
        }
    }
}
