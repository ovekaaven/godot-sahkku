import { Control, PackedStringArray, ResourceLoader, Texture2D, TextureRect, TranslationServer } from "godot";

export default class LangSelect extends Control {
    langFlag!: TextureRect;
    locales!: PackedStringArray;
    locale_index: number = 0;

	override _ready(): void {
        this.langFlag = this.get_node("LangFlag") as TextureRect;
        this.locales = TranslationServer.get_loaded_locales();
        this.change_locale(this.find_initial_locale());
	}

    find_initial_locale(): number {
        const locale = TranslationServer.get_locale();
        const full_index = this.locales.find(locale);
        if (full_index >= 0) return full_index;

        const lang = locale.split("_")[0];
        const lang_index = this.locales.find(lang);
        if (lang_index >= 0) return lang_index;

        const en_index = this.locales.find("en");
        if (en_index >= 0) return en_index;

        return 0;
    }

    display_locale(): void {
        const locale = this.locales.get(this.locale_index);
        this.langFlag.texture = ResourceLoader.load(`res://Assets/Localization/Flags/${locale}.png`) as Texture2D;
    }

    change_locale(new_index: number): void {
        this.locale_index = new_index;
        TranslationServer.set_locale(this.locales.get(this.locale_index));
        this.display_locale();
    }

    _on_prev_lang_button_pressed(): void {
        let new_locale = this.locale_index - 1;
        if (new_locale < 0) {
            new_locale = this.locales.size() - 1;
        }
        this.change_locale(new_locale);
    }

    _on_next_lang_button_pressed(): void {
        let new_locale = this.locale_index + 1;
        if (new_locale >= this.locales.size()) {
            new_locale = 0;
        }
        this.change_locale(new_locale);
    }
}
