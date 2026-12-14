"use client";
import React from "react";
import ModRangeSlider from "./modRangeSlider";

interface MuterProps {
	sliderIndex: number;
	strings: number;
	range: [number, number];
	onChange: (index: number, newRange: [number, number]) => void;
	onDragStart?: () => void;
}

const StringMuter: React.FC<MuterProps> = ({
	sliderIndex,
	strings,
	range,
	onChange,
	onDragStart,
}) => {
	return (
		<div className="min-h-max w-1 ml-2.5 mt-15 mb-4 flex items-center justify-center">
			<ModRangeSlider
				className="thin-slider"
				min={0}
				max={strings}
				value={range}
				orientation="vertical"
				onChange={(val) => onChange(sliderIndex, val)}
				onDragStart={onDragStart}
				ariaLabel={[`String range start`, `String range end`]}
			/>
		</div>
	);
};

export default StringMuter;