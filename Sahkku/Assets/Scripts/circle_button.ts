import {
    BaseButton,
    Callable,
    Color,
    Control,
    Label,
    PropertyHint,
    Texture2D,
    TextureRect,
    Variant,
    Vector2
} from "godot";
import {Export} from "godot.annotations";

export default class CircleButton extends BaseButton {
    @Export(Variant.Type.TYPE_OBJECT, {
        hint: PropertyHint.PROPERTY_HINT_RESOURCE_TYPE,
        hintString: "Texture2D"
    })
    texture_normal: Texture2D | null = null;

    @Export(Variant.Type.TYPE_OBJECT, {
        hint: PropertyHint.PROPERTY_HINT_RESOURCE_TYPE,
        hintString: "Texture2D"
    })
    texture_pressed: Texture2D | null = null;

    @Export(Variant.Type.TYPE_STRING)
    text: string = "";

    @Export(Variant.Type.TYPE_COLOR)
    button_normal_color: Color = Color.WHITE;

    @Export(Variant.Type.TYPE_COLOR)
    button_pressed_color: Color = Color.GRAY;

    @Export(Variant.Type.TYPE_COLOR)
    outline_normal_color: Color = Color.WHITE;

    @Export(Variant.Type.TYPE_COLOR)
    outline_pressed_color: Color = Color.WHITE;

    @Export(Variant.Type.TYPE_FLOAT)
    button_scale: number = 1.0;

    @Export(Variant.Type.TYPE_BOOL)
    keep_size: boolean = true;

    button!: TextureRect;
    outline!: TextureRect;
    label!: Label;

    override _ready(): void {
        this.button = this.get_node("%Button") as TextureRect;
        this.outline = this.get_node("%Outline") as TextureRect;
        this.label = this.get_node("%Label") as Label;

        if (this.text != "") {
            this.label.text = this.text;
            this.label.visible = true;
        } else {
            this.label.visible = false;
        }

        this.button.scale = new Vector2(this.button_scale, this.button_scale);
/*
        this.button.expand_mode = this.keep_size
            ? TextureRect.ExpandMode.EXPAND_KEEP_SIZE
            : TextureRect.ExpandMode.EXPAND_IGNORE_SIZE;
*/
        this.outline.expand_mode = this.keep_size
            ? TextureRect.ExpandMode.EXPAND_KEEP_SIZE
            : TextureRect.ExpandMode.EXPAND_IGNORE_SIZE;
        const child = this.get_child(0) as Control;
        if (child != null) {
            child.minimum_size_changed.connect(Callable.create(this, this.update_minimum_size));
            this.update_minimum_size();
        }

        this.button_down.connect(Callable.create(this, this._on_button_down));
        this.button_up.connect(Callable.create(this, this._on_button_up));
        this.toggled.connect(Callable.create(this, this._on_toggled));

        this.update_pressed_display(false);
        if (this.toggle_mode) {
            this.update_button_display(this.button_pressed);
        }
	}

    override _get_minimum_size(): Vector2 {
        const child = this.get_child(0) as Control;
        if (child == null) return Vector2.ZERO;
        return child.get_combined_minimum_size();
    }

    update_pressed_display(pressed: boolean): void {
        this.outline.self_modulate = pressed ? this.outline_pressed_color : this.outline_normal_color;
        if (!this.toggle_mode) {
            this.update_button_display(pressed);
        }
    }

    update_button_display(pressed: boolean): void {
        if (pressed) {
            this.button.texture = this.texture_pressed ?? this.texture_normal;
            this.button.self_modulate = this.button_pressed_color;
        } else {
            this.button.texture = this.texture_normal;
            this.button.self_modulate = this.button_normal_color;
        }
    }

    _on_button_down(): void {
        this.update_pressed_display(true);
    }

    _on_button_up(): void {
        this.update_pressed_display(false);
    }

    _on_toggled(toggled_on: boolean): void {
        this.update_button_display(toggled_on);
    }
}
