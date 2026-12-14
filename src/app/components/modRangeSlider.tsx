"use client";
import React from "react";
import RangeSlider from "react-range-slider-input";
import "react-range-slider-input/dist/style.css";

interface ModRangeSliderProps {
	min: number;
	max: number;
	value: [number, number];
	orientation?: "horizontal" | "vertical";
	onChange: (value: [number, number]) => void;
	onDragStart?: () => void;
	className?: string;
	ariaLabel?: [string, string];
}

const translateRange = (
	range: [number, number],
	min: number,
	max: number,
	delta: number,
): [number, number] | null => {
	// Snap to the integer grid first so every key press moves each handle by
	// exactly one (otherwise fractional drag values cause apparent jumps of 2).
	const [lo, hi] = range;
	const baseLo = Math.round(lo);
	const baseHi = Math.round(hi);
	let nextLo = baseLo + delta;
	let nextHi = baseHi + delta;

	if (nextLo < min) {
		nextHi += min - nextLo;
		nextLo = min;
	}
	if (nextHi > max) {
		nextLo -= nextHi - max;
		nextHi = max;
	}
	if (nextLo >= nextHi) return null;

	return [nextLo, nextHi];
};

const ModRangeSlider: React.FC<ModRangeSliderProps> = ({
	min,
	max,
	value,
	orientation = "horizontal",
	onChange,
	onDragStart,
	className,
	ariaLabel,
}) => {
	// Shift+arrows: move BOTH handles together (translate the range).
	// Ctrl+arrows: move both handles together but with a bigger step (faster).
	// Intercepted in the CAPTURE phase and stopped, so the slider's own thumb
	// handler never also moves a single handle.
	const handleKeyDownCapture = (e: React.KeyboardEvent<HTMLDivElement>) => {
		if (!(e.shiftKey || e.ctrlKey)) return;

		let dir: number | null = null;
		if (e.key === "ArrowRight" || e.key === "ArrowDown") dir = 1;
		else if (e.key === "ArrowLeft" || e.key === "ArrowUp") dir = -1;
		if (dir === null) return;

		e.preventDefault();
		e.stopPropagation();
		const step = e.shiftKey ? 1 : 3;
		const next = translateRange(value, min, max, dir * step);
		if (next) {
			onChange([Math.round(next[0]), Math.round(next[1])]);
		}
	};

	return (
		<div className="mod-slider-wrap" onKeyDownCapture={handleKeyDownCapture}>
			<RangeSlider
				className={className}
				min={min}
				max={max}
				step={1}
				value={value}
				orientation={orientation}
				onInput={(val: [number, number]) => onChange(val)}
				onThumbDragStart={onDragStart}
				onRangeDragStart={onDragStart}
				ariaLabel={ariaLabel}
			/>
		</div>
	);
};

export default ModRangeSlider;