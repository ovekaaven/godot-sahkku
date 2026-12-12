import { AudioStreamPlayer, Button, Control, DisplayServer, String, OptionButton, OS, ProjectSettings } from "godot";
import Settings, { Mode } from "./settings";
import CircleButton from "./circle_button";

export default class MainMenu extends Control {
	mainMenuPanel!: Control;
	optionsPanel!: Control;
	optionsControls!: Control;
	evenControl!: CircleButton;
	difficultyContainer!: Control;
	difficultyControl!: OptionButton;
	p1Control!: OptionButton;
	p2Control!: OptionButton;
	kingControl!: OptionButton;
	soundToggle!: CircleButton;
	musicToggle!: CircleButton;
	musicPlayer!: AudioStreamPlayer;

	override _ready(): void {
		this.mainMenuPanel = this.get_node("%MainMenuPanel") as Control;
		this.soundToggle = this.get_node("%SoundToggle") as CircleButton;
		this.musicToggle = this.get_node("%MusicToggle") as CircleButton;
		this.optionsPanel = this.get_node("%OptionsPanel") as Control;
		this.optionsControls = this.get_node("%OptionsControls") as Control;
		this.difficultyContainer = this.optionsControls.get_node("DifficultyContainer") as Control;
		this.difficultyControl = this.optionsControls.get_node("DifficultyControl") as OptionButton;
		this.evenControl = this.optionsControls.get_node("EvenControl") as CircleButton;
		this.p1Control = this.optionsControls.get_node("P1Control") as OptionButton;
		this.p2Control = this.optionsControls.get_node("P2Control") as OptionButton;
		this.kingControl = this.optionsControls.get_node("KingControl") as OptionButton;
		this.musicPlayer = this.get_node("/root/MusicPlayer") as AudioStreamPlayer;

		if (OS.has_feature('web')) {
			const quitButton = this.get_node("%QuitButton") as Button;
			const fullScreenButton = this.get_node("%FullScreenButton") as Button;
			quitButton.visible = false;
			fullScreenButton.visible = false;
		}

		this.soundToggle.button_pressed = Settings.instance.enableSound;
		this.musicToggle.button_pressed = Settings.instance.enableMusic;
		this.difficultyControl.selected = this.difficultyControl.get_item_index(Settings.instance.difficulty);
		this.evenControl.button_pressed = Settings.instance.evenOdds;
		this.p1Control.selected = Settings.instance.p1Model;
		this.p2Control.selected = Settings.instance.p2Model;
		this.kingControl.selected = Settings.instance.kingModel;
	}

	_on_quit_button_pressed(): void {
		this.get_tree().quit();
	}

	_on_rules_button_pressed(): void {
		const file_name = "SahkkuRules.pdf";
		const full_path = OS.has_feature("editor") ?
			ProjectSettings.globalize_path("res://" + file_name) :
			String.path_join(String.get_base_dir(OS.get_executable_path()), file_name);
		OS.shell_open(full_path);
	}

	_on_full_screen_button_pressed(): void {
		const old_mode = DisplayServer.window_get_mode();
		DisplayServer.window_set_mode(
			old_mode == DisplayServer.WindowMode.WINDOW_MODE_FULLSCREEN
				? DisplayServer.WindowMode.WINDOW_MODE_WINDOWED
				: DisplayServer.WindowMode.WINDOW_MODE_FULLSCREEN
		);
	}

	_on_sound_toggle_toggled(toggled_on: boolean): void {
		Settings.instance.enableSound = toggled_on;
	}

	_on_music_toggle_toggled(toggled_on: boolean): void {
		Settings.instance.enableMusic = toggled_on;
		if (this.musicPlayer != null)
		{
			this.musicPlayer.playing = toggled_on;
		}
	}

	_open_options(): void {
		const is_solo = Settings.instance.mode == Mode.Solo;
		this.difficultyContainer.visible = is_solo;
		this.difficultyControl.visible = is_solo;

		this.mainMenuPanel.visible = false;
		this.optionsPanel.visible = true;
	}

	_close_options(): void {
		this.optionsPanel.visible = false;
		this.mainMenuPanel.visible = true;
	}

	_on_solo_button_pressed(): void {
		Settings.instance.mode = Mode.Solo;
		this._open_options();
	}

	_on_versus_button_pressed(): void {
		Settings.instance.mode = Mode.Versus;
		this._open_options();
	}

	_on_back_button_pressed(): void {
		this._close_options();
	}

	_on_play_button_pressed(): void {
		if (Settings.instance.mode == Mode.Solo) {
			Settings.instance.difficulty = this.difficultyControl.get_selected_id();
		}
		Settings.instance.evenOdds = this.evenControl.button_pressed;
		Settings.instance.p1Model = this.p1Control.selected;
		Settings.instance.p2Model = this.p2Control.selected;
		Settings.instance.kingModel = this.kingControl.selected;
		this.get_tree().change_scene_to_file("res://Assets/Scenes/Game.tscn");
	}
}
