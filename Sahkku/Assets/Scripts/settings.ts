import { Node } from "godot";
import { RuleSet, loadShippedRuleset } from "sahkku";

export enum Mode { Solo, Versus}
export enum Model { Wood, Stone }
export enum Difficulty { Cakewalk, Easy, Medium, Hard}

export default class Settings extends Node {
    public static instance: Settings;

    enableSound: boolean = true;
    enableMusic: boolean = true;

    mode: Mode = Mode.Solo;
    difficulty: Difficulty = Difficulty.Easy;
	evenOdds: boolean = true;
	p1Model: Model = Model.Wood;
	p2Model: Model = Model.Wood;
	kingModel: Model = Model.Wood;
	ruleSet: RuleSet = loadShippedRuleset();

    constructor() {
        super();
        Settings.instance = this;
    }
}
