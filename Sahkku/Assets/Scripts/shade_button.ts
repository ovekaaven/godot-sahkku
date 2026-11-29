import { Callable, Color, TextureButton, Variant } from "godot";
import { Export } from "godot.annotations";

export default class ShadeButton extends TextureButton {
	@Export(Variant.Type.TYPE_COLOR)
	normal_color: Color = Color.WHITE;

	@Export(Variant.Type.TYPE_COLOR)
	pressed_color: Color = Color.GRAY;

	override _ready(): void {
		this.button_down.connect(Callable.create(this, this._on_button_down));
		this.button_up.connect(Callable.create(this, this._on_button_up));
		this.self_modulate = this.normal_color;
	}

	_on_button_down(): void {
		this.self_modulate = this.pressed_color;
	}

	_on_button_up(): void {
		this.self_modulate = this.normal_color;
	}
}
