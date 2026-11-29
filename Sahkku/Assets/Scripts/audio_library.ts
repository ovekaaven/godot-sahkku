import { AudioStream, GDictionary, PropertyHint, Resource, Variant } from "godot";
import { Export } from "godot.annotations";

export default class AudioLibrary extends Resource {
	@Export(Variant.Type.TYPE_DICTIONARY, {
		hint: PropertyHint.PROPERTY_HINT_DICTIONARY_TYPE,
		hintString: `${Variant.Type.TYPE_STRING}:;${Variant.Type.TYPE_OBJECT}/${PropertyHint.PROPERTY_HINT_RESOURCE_TYPE}:AudioStream`
	})
	sounds: GDictionary<Record<string, AudioStream>> = new GDictionary<Record<string, AudioStream>>();
}
