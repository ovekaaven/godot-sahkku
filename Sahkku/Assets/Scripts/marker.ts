import { CollisionObject3D } from "godot";

export default class Marker extends CollisionObject3D {
	override _ready(): void {
		this.visible = false;
	}

	override _process(delta: number): void {
	}

	selectable(enable: boolean): void {
		this.visible = enable;
	}
}
