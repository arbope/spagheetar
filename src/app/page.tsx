"use client";

import { RefreshCcw, Github, AudioLines, Info, Undo2, Sparkles } from "lucide-react";
import Tuner from "./components/tuner";
import ChordPopup from "./components/chords";
import ScaleChordsPopup from "./components/scaleChords";
import InfoPopup from "./components/infoPopup";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import GuitarApp from "./components/guitarApp";
import { Scale, Interval, Note } from "tonal";
import StyleSidebar from "./components/styleSidebar";
import SnowFlake from "./components/snowFlake";
import SettingsSidebar from "./components/settingsSidebar";
import { COLORS, modes, chords, notes, getKeyShift, DEF_COLORS } from "./constants";

const NUM_STRING_SLIDERS = 1;
const NUM_FRET_SLIDERS = 1;

export default function Home() {
	const [mounted, setMounted] = useState(false);

	// --- 1. UI & SIDEBAR STATE ---
	const [stylesSidebarOpen, setStylesSidebarOpen] = useState(false);
	const [settingsSidebarOpen, setSettingsSidebarOpen] = useState(false);
	const [animatedBg, setAnimatedBg] = useState(false);
	const [activePickerIndex, setActivePickerIndex] = useState<number | null>(
		null,
	);
	const [activeBgPickerIndex, setActiveBgPickerIndex] = useState<number | null>(
		null,
	);
	const [showTuner, setShowTuner] = useState(false);
	const [duration, setDuration] = useState(15);
	const [detectedScales, setDetectedScales] = useState<string[]>([]);
	const [previewScale, setPreviewScale] = useState<{
		root: string;
		mode: string;
	} | null>(null);
	const [keybindsEnabled, setKeybindsEnabled] = useState(true);
	const [infoPopupOpen, setInfoPopupOpen] = useState(false);
	const [scalesCollapsed, setScalesCollapsed] = useState(false);
	const [scalesIndex, setScalesIndex] = useState(0);
	const [customScales, setCustomScales] = useState<string[]>([]);
	const [isCustomInputOpen, setIsCustomInputOpen] = useState(false);
	const [customInputValue, setCustomInputValue] = useState("");

	// Stable callback so the closed popups' "reset preview on close" effects
	// don't re-fire (and wipe the preview) on every parent re-render.
	const handlePreview = useCallback(
		(preview: { root: string; mode: string } | null) =>
			setPreviewScale(preview),
		[],
	);

	// --- UNDO / BACK HISTORY ---
	interface Snapshot {
		strings: number;
		frets: number;
		mode: string;
		root: string;
		tuning: string[];
		customIntervals: number[];
		detectionIntervals: number[];
		sliderRanges: [number, number][];
		mutedFrets: [number, number][];
		detectedScales: string[];
	}

	const historyRef = useRef<Snapshot[]>([]);
	const stateRef = useRef<Snapshot | null>(null);
	const [, setUndoVersion] = useState(0);
	const scrollOnNextRender = useRef(false);

	useEffect(() => {
		stateRef.current = {
			strings,
			frets,
			mode,
			root,
			tuning: [...tuning],
			customIntervals: [...customIntervals],
			detectionIntervals: [...detectionIntervals],
			sliderRanges: sliderRanges.map((r) => [...r] as [number, number]),
			mutedFrets: mutedFrets.map((r) => [...r] as [number, number]),
			detectedScales: [...detectedScales],
		};
	});

	const pushHistory = useCallback(() => {
		if (!stateRef.current) return;
		historyRef.current.push(stateRef.current);
		if (historyRef.current.length > 50) historyRef.current.shift();
		setUndoVersion((v) => v + 1);
	}, []);

	const canUndo = historyRef.current.length > 0;

	const undo = () => {
		const prev = historyRef.current.pop();
		if (!prev) return;
		setStrings(prev.strings);
		setFrets(prev.frets);
		setMode(prev.mode);
		setRoot(prev.root);
		setTuning(prev.tuning);
		setCustomIntervals(prev.customIntervals);
		setDetectionIntervals(prev.detectionIntervals);
		setSliderRanges(prev.sliderRanges);
		setMutedFrets(prev.mutedFrets);
		setDetectedScales(prev.detectedScales);
		setUndoVersion((v) => v + 1);
	};

	// --- 2. CORE GUITAR CONFIGURATION ---
	const [strings, setStrings] = useState<number>(6);
	const [frets, setFrets] = useState<number>(12);
	const [mode, setMode] = useState<string>("major");
	const [root, setRoot] = useState<string>("c");
	const [tuning, setTuning] = useState<string[]>([
		"e",
		"b",
		"g",
		"d",
		"a",
		"e",
	]);

	// --- 3. INTERVALS & COLORS ---
	const [customIntervals, setCustomIntervals] = useState<number[]>([]);
	const [detectionIntervals, setDetectionIntervals] = useState<number[]>([]);
	const [customColors, setCustomColors] = useState<string[]>([...COLORS]);

	// --- 4. SELECTION & MUTING STATE ---
	const [sliderRanges, setSliderRanges] = useState<[number, number][]>(
		Array.from({ length: NUM_STRING_SLIDERS }, () => [0, 6]),
	);
	const [mutedFrets, setMutedFrets] = useState<[number, number][]>(
		Array.from({ length: NUM_FRET_SLIDERS }, () => [0, 12]),
	);

	const [bgColors, setBgColors] = useState({
		first: "#034f1b",
		second: "#bd3634",
		third: "#ceac5c",
	});

	// Hydrate from localStorage and DOM styles after mount
	useEffect(() => {
		setMounted(true);

		const savedStrings = localStorage.getItem("strings");
		const savedFrets = localStorage.getItem("frets");
		const savedMode = localStorage.getItem("mode");
		const savedRoot = localStorage.getItem("root");
		const savedTuning = localStorage.getItem("tuning");

		if (savedStrings) setStrings(JSON.parse(savedStrings));
		if (savedFrets) setFrets(JSON.parse(savedFrets));
		if (savedMode) setMode(JSON.parse(savedMode));
		if (savedRoot) setRoot(JSON.parse(savedRoot));
		if (savedTuning) setTuning(JSON.parse(savedTuning));

		const savedCustomScales = localStorage.getItem("customScales");
		if (savedCustomScales) setCustomScales(JSON.parse(savedCustomScales));

		const rootStyles = getComputedStyle(document.documentElement);
		setBgColors({
			first: rootStyles.getPropertyValue("--first-color").trim() || "#034f1b",
			second: rootStyles.getPropertyValue("--second-color").trim() || "#bd3634",
			third: rootStyles.getPropertyValue("--third-color").trim() || "#ceac5c",
		});
	}, []);

	// --- 5. DERIVED STATE ---
	const activeStrings = useMemo(() => {
		const nextActive = Array(strings).fill(false);
		sliderRanges.forEach(([min, max]) => {
			for (let i = Math.floor(min); i < Math.ceil(max); i++) {
				if (i >= 0 && i < strings) nextActive[i] = true;
			}
		});
		return nextActive;
	}, [sliderRanges, strings]);

	// --- 6. PERSISTENCE & BOUNDS SYNC ---
	useEffect(() => {
		if (!mounted) return;
		localStorage.setItem("mode", JSON.stringify(mode));
	}, [mode, mounted]);

	useEffect(() => {
		if (!mounted) return;
		localStorage.setItem("root", JSON.stringify(root));
	}, [root, mounted]);

	useEffect(() => {
		if (!mounted) return;
		localStorage.setItem("tuning", JSON.stringify(tuning));
	}, [tuning, mounted]);

	useEffect(() => {
		if (!mounted) return;
		localStorage.setItem("customScales", JSON.stringify(customScales));
	}, [customScales, mounted]);

	useEffect(() => {
		if (!mounted) return;
		localStorage.setItem("strings", JSON.stringify(strings));
		setSliderRanges((prev) =>
			prev.map(([min, max]) => [
				Math.min(min, strings),
				max >= strings - 1 || max === 0 ? strings : Math.min(max, strings),
			]),
		);
	}, [strings, mounted]);

	useEffect(() => {
		if (!mounted) return;
		localStorage.setItem("frets", JSON.stringify(frets));
		setMutedFrets((prev) =>
			prev.map(([min, max]) => [
				Math.min(min, frets),
				max >= frets - 1 || max === 0 ? frets : Math.min(max, frets),
			]),
		);
	}, [frets, mounted]);

	useEffect(() => {
		setTuning((prev) => {
			if (prev.length === strings) return prev;
			if (prev.length < strings) {
				const diff = strings - prev.length;
				const lastNote = prev[prev.length - 1] || "e";
				const newNotes = Array(diff).fill(
					notes[(getKeyShift(lastNote) - 5 + 12) % 12],
				);
				return [...prev, ...newNotes];
			}
			return prev.slice(0, strings);
		});
	}, [strings]);

	useEffect(() => {
		if (animatedBg) {
			document.documentElement.style.setProperty(
				"--duration",
				duration.toString(),
			);
		}
	}, [duration, animatedBg]);

	// --- 7. HANDLERS ---
	const handleSliderChange = (index: number, newRange: [number, number]) => {
		setSliderRanges((prev) => {
			const next = [...prev];
			next[index] = newRange;
			return next;
		});
	};

	const handleFretSliderChange = (
		index: number,
		newRange: [number, number],
	) => {
		setMutedFrets((prev) => {
			const next = [...prev];
			next[index] = newRange;
			return next;
		});
	};

	const addStringSlider = () => {
		pushHistory();
		setSliderRanges((prev) => [...prev, [0, strings]]);
	};
	const addFretSlider = () => {
		pushHistory();
		setMutedFrets((prev) => [...prev, [0, frets]]);
	};
	const removeStringSlider = () => {
		pushHistory();
		setSliderRanges((prev) =>
			prev.length > 1 ? prev.slice(0, -1) : prev,
		);
	};
	const removeFretSlider = () => {
		pushHistory();
		setMutedFrets((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
	};

	const addString = () => {
		pushHistory();
		setStrings((s) => Math.min(20, s + 1));
	};
	const removeString = () => {
		pushHistory();
		setStrings((s) => Math.max(1, s - 1));
	};
	const addFret = () => {
		pushHistory();
		setFrets((f) => Math.min(50, f + 1));
	};
	const removeFret = () => {
		pushHistory();
		setFrets((f) => Math.max(3, f - 1));
	};

	const parseScale = (scaleName: string) => {
		const parts = scaleName.split(" ");
		return {
			root: parts[0].toLowerCase(),
			mode: parts.slice(1).join(" "),
		};
	};

	const toggleCustomInterval = (interval: number) => {
		pushHistory();
		setCustomIntervals((prev) =>
			prev.includes(interval)
				? prev.filter((i) => i !== interval)
				: [...prev, interval],
		);
	};

	const computeDetectedScales = useCallback(
		(intervals: number[], r: string): string[] => {
			if (intervals.length === 0) return [];
			const notesInSet = intervals.map((i) =>
				Note.transpose(r, Interval.fromSemitones(i)),
			);
			const distinctNotes = [...new Set(notesInSet.map((n) => Note.get(n).pc))];

			let allMatches: string[] = [];
			distinctNotes.forEach((tonic) => {
				const matches = Scale.detect(notesInSet, { tonic });
				allMatches = [...allMatches, ...matches];
			});
			return [...new Set(allMatches)];
		},
		[],
	);

	const toggleDetectionInterval = (interval: number) => {
		pushHistory();
		setDetectionIntervals((prev) => {
			const next = prev.includes(interval)
				? prev.filter((i) => i !== interval)
				: [...prev, interval];

			if (next.length > 0) {
				setDetectedScales(computeDetectedScales(next, root));
			} else {
				setDetectedScales([]);
			}
			return next;
		});
	};

	// Clicking a note in ANY key/scale switches to detection mode, carrying the
	// current scale's notes TOGGLED with the clicked note: a note already in the
	// set is removed, a note outside it is added.
	const handleEnterDetection = (interval: number, currentRoot: string) => {
		pushHistory();
		const currentIntervals =
			mode === "detection"
				? detectionIntervals
				: mode === "custom"
					? customIntervals
					: modes[mode] || chords[mode] || modes["major"];
		const next = currentIntervals.includes(interval)
			? currentIntervals.filter((i) => i !== interval)
			: [...currentIntervals, interval];
		setRoot(currentRoot);
		setMode("detection");
		setDetectionIntervals(next);
		setDetectedScales(computeDetectedScales(next, currentRoot));
	};

	const handleSelectDetectedScale = (scaleName: string) => {
		pushHistory();
		const { root: newRoot, mode: newMode } = parseScale(scaleName);
		setRoot(newRoot);
		setMode(newMode);
		setDetectionIntervals([]);
		setDetectedScales([]);
	};

	// Pitch classes currently present in detection mode.
	const detectionPitchClasses = useMemo(() => {
		if (mode !== "detection") return new Set<number>();
		return new Set(
			[...new Set(detectionIntervals.map((i) => (getKeyShift(root) + i) % 12))],
		);
	}, [mode, detectionIntervals, root]);

	// Scales whose note set is an exact match for the current detected notes.
	const exactMatchScales = useMemo(() => {
		if (mode !== "detection") return new Set<string>();
		return new Set(
			detectedScales.filter((scale) => {
				const { root: sRoot, mode: sMode } = parseScale(scale);
				const intervals = modes[sMode] || chords[sMode] || [];
				if (intervals.length === 0) return false;
				const scalePcs = new Set(
					intervals.map((i) => (getKeyShift(sRoot) + i) % 12),
				);
				if (scalePcs.size !== detectionPitchClasses.size) return false;
				for (const pc of scalePcs) {
					if (!detectionPitchClasses.has(pc)) return false;
				}
				return true;
			}),
		);
	}, [detectedScales, detectionPitchClasses, mode]);

	// Combined, in order: [add-custom entry] → [exact matches] → [other detected]
	// → [saved custom scales].
	const ADD_CUSTOM_KEY = "__add_custom__";
	const visibleScales = useMemo(() => {
		const exact = detectedScales.filter((s) => exactMatchScales.has(s));
		const rest = detectedScales.filter((s) => !exactMatchScales.has(s));
		return [ADD_CUSTOM_KEY, ...exact, ...rest, ...customScales];
	}, [detectedScales, exactMatchScales, customScales]);

	// New note set -> reopen the suggested-scales popup and reset navigation to
	// the first real scale.
	useEffect(() => {
		setScalesCollapsed(false);
		setScalesIndex(1);
	}, [detectionIntervals]);

	// Keep the highlighted scale in view when navigating with the arrows. Only
	// scrolls when the index changed via the keyboard — hovering must never
	// trigger scrolling, or the smooth scroll shifts cards under the cursor and
	// causes an endless hover->scroll loop.
	useEffect(() => {
		if (!scrollOnNextRender.current) return;
		scrollOnNextRender.current = false;
		const el = document.querySelector(
			`[data-scale-index="${scalesIndex}"]`,
		);
		el?.scrollIntoView({
			behavior: "smooth",
			block: "nearest",
			inline: "nearest",
		});
	}, [scalesIndex]);

	const addCustomScale = (name: string) => {
		const clean = name.trim();
		if (!clean) return;
		if (detectedScales.includes(clean)) return;
		let next: string[];
		if (customScales.includes(clean)) {
			next = customScales;
		} else {
			next = [...customScales, clean];
			setCustomScales(next);
		}
		// new item sits right after the detected block
		setScalesIndex(1 + detectedScales.length + (next.length - 1));
		setPreviewScale(parseScale(clean));
		setIsCustomInputOpen(false);
		setCustomInputValue("");
	};

	// --- KEYBINDINGS ---
	useEffect(() => {
		if (!keybindsEnabled) return;

		const handleKeyDown = (event: KeyboardEvent) => {
			const target = event.target as HTMLElement;
			if (
				target.tagName === "INPUT" ||
				target.tagName === "TEXTAREA" ||
				target.tagName === "SELECT"
			) {
				return;
			}

			const scalesVisible =
				mode === "detection" &&
				detectedScales.length > 0 &&
				!scalesCollapsed;
			const onSlider = !!target.closest?.(".range-slider");

			switch (event.key.toLowerCase()) {
				case "s": {
					event.preventDefault();
					if (event.shiftKey) addFretSlider();
					else addStringSlider();
					break;
				}
				case "d": {
					event.preventDefault();
					if (event.shiftKey) removeFretSlider();
					else removeStringSlider();
					break;
				}
				case "j": {
					event.preventDefault();
					addString();
					break;
				}
				case "k": {
					event.preventDefault();
					removeString();
					break;
				}
				case "l": {
					event.preventDefault();
					addFret();
					break;
				}
				case "h": {
					event.preventDefault();
					removeFret();
					break;
				}
				case "f": {
					event.preventDefault();
					pushHistory();
					setMode("detection");
					break;
				}
				case "arrowright":
				case "arrowleft": {
					if (!scalesVisible || onSlider) break;
					event.preventDefault();
					scrollOnNextRender.current = true;
					const dir = event.key === "ArrowRight" ? 1 : -1;
					const next =
						(scalesIndex + dir + visibleScales.length) %
						visibleScales.length;
					setScalesIndex(next);
					const item = visibleScales[next];
					setPreviewScale(
						item === ADD_CUSTOM_KEY ? null : parseScale(item),
					);
					break;
				}
				case "enter": {
					if (!scalesVisible || onSlider) break;
					event.preventDefault();
					const item = visibleScales[scalesIndex];
					if (item === ADD_CUSTOM_KEY) {
						setIsCustomInputOpen(true);
					} else {
						handleSelectDetectedScale(item);
					}
					break;
				}
				case "escape": {
					setInfoPopupOpen(false);
					if (
						mode === "detection" &&
						detectedScales.length > 0 &&
						!scalesCollapsed
					) {
						setScalesCollapsed(true);
					}
					break;
				}
				default:
					break;
			}
		};

		document.addEventListener("keydown", handleKeyDown);
		return () => document.removeEventListener("keydown", handleKeyDown);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [keybindsEnabled, strings, frets, mode, detectedScales, scalesCollapsed, scalesIndex, visibleScales]);

	function updateColor(index: number, newColor: string) {
		setCustomColors((prev) => {
			const next = [...prev];
			next[index] = newColor;
			return next;
		});
	}

	function resetColors() {
		setCustomColors([...DEF_COLORS]);
	}

	function updateBgColor(name: "first" | "second" | "third", color: string) {
		document.documentElement.style.setProperty(`--${name}-color`, color);
		setBgColors((prev) => ({ ...prev, [name]: color }));
	}

	function resetSettings() {
		localStorage.removeItem("strings");
		localStorage.removeItem("frets");
		localStorage.removeItem("mode");
		localStorage.removeItem("root");
		localStorage.removeItem("tuning");

		historyRef.current = [];
		setUndoVersion((v) => v + 1);

		setStrings(6);
		setFrets(12);
		setMode("major");
		setRoot("c");
		setTuning(["e", "b", "g", "d", "a", "e"]);
		setCustomIntervals([]);
		setDetectionIntervals([]);
		resetColors();
		setAnimatedBg(false);
		setSliderRanges(Array.from({ length: NUM_STRING_SLIDERS }, () => [0, 6]));
		setMutedFrets(Array.from({ length: NUM_FRET_SLIDERS }, () => [0, 12]));
	}

	const animationClass = animatedBg ? "animated-gradient-bg" : "";

	return (
		<motion.div
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			style={{
				background: animatedBg
					? undefined
					: `linear-gradient(135deg, var(--first-color), var(--third-color), var(--second-color))`,
			}}
			className={`${animationClass} flex flex-col justify-center min-h-screen font-[family-name:var(--font-geist-sans)]`}
		>
			<SnowFlake enabled={animatedBg} />

			<p className="absolute top-2 left-1/2 -translate-x-1/2 text-5xl transform transition-all duration-1500 hover:translate-y-3 hover:text-black text-center select-none">
				𝕾𝕻𝕬𝕲𝕳𝕰𝕰𝕿𝕬𝕽
			</p>

			<div className="absolute bottom-2 w-screen flex gap-3 justify-center items-center z-10">
				<StyleSidebar
					stylesSidebarOpen={stylesSidebarOpen}
					setStylesSidebarOpen={setStylesSidebarOpen}
					activePickerIndex={activePickerIndex}
					setActivePickerIndex={setActivePickerIndex}
					activeBgPickerIndex={activeBgPickerIndex}
					setActiveBgPickerIndex={setActiveBgPickerIndex}
					customColors={customColors}
					setCustomColors={setCustomColors}
					bgColors={bgColors}
					setBgColors={setBgColors}
					animatedBg={animatedBg}
					setAnimatedBg={setAnimatedBg}
					duration={duration}
					setDuration={setDuration}
					updateColor={updateColor}
					updateBgColor={updateBgColor}
				/>

				<a
					href="https://github.com/arbope/spagheetar"
					target="_blank"
					rel="noopener noreferrer"
					className="text-2xl text-center cursor-pointer transition-transform duration-700 transform hover:text-gray-800 z-10"
				>
					<Github size={36} />
				</a>

				<button
					type="button"
					onClick={resetSettings}
					aria-label="Reset settings"
					className="text-2xl cursor-pointer transition-transform duration-700 transform hover:-rotate-[180deg] hover:text-gray-800 z-10"
				>
					<RefreshCcw size={36} />
				</button>

				<button
					type="button"
					onClick={undo}
					disabled={!canUndo}
					aria-label="Undo last change"
					title="Undo last change"
					className="text-2xl cursor-pointer transition-transform duration-700 transform hover:-rotate-[180deg] hover:text-gray-800 z-10 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:rotate-0"
				>
					<Undo2 size={36} />
				</button>

				<Tuner showTuner={showTuner} setShowTuner={setShowTuner} />

				<ChordPopup
					tuning={tuning}
					strings={strings}
					root={root}
					mode={mode}
					setRoot={setRoot}
					setMode={setMode}
					onPreview={handlePreview}
				/>

				<ScaleChordsPopup
					tuning={tuning}
					strings={strings}
					root={root}
					mode={mode}
					setRoot={setRoot}
					setMode={setMode}
					onPreview={handlePreview}
				/>

				<SettingsSidebar
					strings={strings}
					setStrings={setStrings}
					frets={frets}
					setFrets={setFrets}
					mode={mode}
					setMode={setMode}
					root={root}
					setRoot={setRoot}
					settingsSidebarOpen={settingsSidebarOpen}
					setSettingsSidebarOpen={setSettingsSidebarOpen}
				/>

				<InfoPopup
					open={infoPopupOpen}
					setOpen={setInfoPopupOpen}
					keybindsEnabled={keybindsEnabled}
					setKeybindsEnabled={setKeybindsEnabled}
				/>

				<button
					type="button"
					onClick={() => setInfoPopupOpen((prev) => !prev)}
					aria-label="Toggle keybind info"
					className="text-2xl cursor-pointer transition-transform duration-700 transform hover:text-gray-800 z-10"
				>
					<Info size={36} />
				</button>

				<button
					type="button"
					// onClick={() => setShowChordsPopup((prev) => !prev)}
					aria-label="Toggle chord display"
					className="text-2xl cursor-pointer transition-transform duration-700 transform hover:text-gray-800 z-10"
				>
					<AudioLines size={36} />
				</button>
			</div>

			<div className="w-screen h-screen overflow-hidden flex items-center justify-center">
				{mode === "detection" && detectedScales.length > 0 && !scalesCollapsed && (
					<motion.div
						initial={{ y: 20, opacity: 0 }}
						animate={{ y: 0, opacity: 1 }}
						exit={{ y: 20, opacity: 0 }}
						className="absolute top-24 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2"
					>
						<span className="text-xs font-bold uppercase tracking-widest text-white/50">
							Suggested Scales <span className="ml-1 opacity-60">← →</span>
						</span>
						<div className="flex gap-2 overflow-x-auto pb-3 px-4 max-w-[90vw] no-scrollbar">
							{visibleScales.map((item, i) => {
								if (item === ADD_CUSTOM_KEY) {
									if (isCustomInputOpen) {
										return (
											<input
												key={ADD_CUSTOM_KEY}
												data-scale-index={i}
												type="text"
												autoFocus
												value={customInputValue}
												placeholder='e.g. "C harmonic minor"'
												onChange={(e) =>
													setCustomInputValue(e.target.value)
												}
												onKeyDown={(e) => {
													if (e.key === "Enter") {
														e.preventDefault();
														addCustomScale(customInputValue);
													} else if (e.key === "Escape") {
														setIsCustomInputOpen(false);
														setCustomInputValue("");
													}
												}}
												onBlur={() => {
													setIsCustomInputOpen(false);
													setCustomInputValue("");
												}}
												className={`whitespace-nowrap w-44 px-3 py-1 rounded-2xl bg-white/15 border backdrop-blur-md text-white text-sm focus:outline-none ${
													i === scalesIndex
														? "ring-2 ring-blue-400/70 border-blue-300/70"
														: "border-white/30"
												}`}
											/>
										);
									}
									return (
										<button
											key={ADD_CUSTOM_KEY}
											data-scale-index={i}
											type="button"
											onClick={() => setIsCustomInputOpen(true)}
											onMouseEnter={() => {
												setScalesIndex(i);
												setPreviewScale(null);
											}}
											onMouseLeave={() => setPreviewScale(null)}
											className={`whitespace-nowrap px-3 py-1 border border-dashed backdrop-blur-md rounded-2xl text-white/70 text-sm transition-all active:scale-95 ${
												i === scalesIndex
													? "ring-2 ring-blue-400/70 border-white/50 bg-white/20"
													: "bg-white/10 hover:bg-white/20 border-white/30"
											}`}
										>
											+ custom
										</button>
									);
								}
								const isExact = exactMatchScales.has(item);
								const isActive = i === scalesIndex;
								return (
									<button
										key={item}
										data-scale-index={i}
										onClick={() => handleSelectDetectedScale(item)}
										onMouseEnter={() => {
											setScalesIndex(i);
											setPreviewScale(parseScale(item));
										}}
										onMouseLeave={() => setPreviewScale(null)}
										className={`whitespace-nowrap px-4 py-1 border backdrop-blur-md rounded-2xl text-white text-sm transition-all active:scale-95 ${
											isExact
												? "bg-emerald-500/40 border-emerald-300/70 ring-1 ring-emerald-300/50 shadow-lg shadow-emerald-500/30"
												: "bg-white/10 hover:bg-white/25 border-white/20 hover:ring-1 hover:ring-white/40"
										} ${
											isActive &&
											"ring-2 ring-blue-400/70 border-blue-300/70"
										}`}
									>
										{item}
									</button>
								);
							})}
						</div>
					</motion.div>
				)}

				{mode === "detection" && detectedScales.length > 0 && scalesCollapsed && (
					<motion.button
						initial={{ opacity: 0, y: 6 }}
						animate={{ opacity: 1, y: 0 }}
						exit={{ opacity: 0, y: 6 }}
						type="button"
						onClick={() => {
							setScalesCollapsed(false);
							setScalesIndex(1);
							const first = visibleScales[1];
							setPreviewScale(
								first && first !== ADD_CUSTOM_KEY
									? parseScale(first)
									: null,
							);
						}}
						aria-label="Show suggested scales"
						className="absolute top-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/40 text-xs backdrop-blur-md hover:bg-white/10 hover:text-white/70 transition-all active:scale-95"
					>
						<Sparkles size={14} />
						<span>Suggested scales</span>
						<span className="ml-0.5 opacity-70">
							{detectedScales.length}
						</span>
					</motion.button>
				)}

				<div className="rotate-90 md:rotate-0 origin-center">
					<GuitarApp
						mode={
							previewScale
								? (previewScale.mode as keyof typeof modes)
								: (mode as keyof typeof modes)
						}
						root={previewScale ? previewScale.root : root}
						detectionIntervals={previewScale ? [] : detectionIntervals}
						customIntervals={previewScale ? [] : customIntervals}
						setMode={setMode}
						setRoot={setRoot}
						strings={strings}
						setStrings={setStrings}
						frets={frets}
						setFrets={setFrets}
						tuning={tuning}
						setTuning={setTuning}
						toggleCustomInterval={toggleCustomInterval}
						toggleDetectionInterval={toggleDetectionInterval}
						activeStrings={activeStrings}
						setActiveStrings={() => {}}
						handleActiveStringsChange={handleSliderChange}
						sliderRanges={sliderRanges}
						mutedFrets={mutedFrets}
						handleFretSliderChange={handleFretSliderChange}
						onEnterDetection={handleEnterDetection}
						onStringSliderDragStart={pushHistory}
						onFretSliderDragStart={pushHistory}
					/>
				</div>
			</div>
		</motion.div>
	);
}
