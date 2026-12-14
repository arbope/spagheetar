"use client";
import React, { useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Keyboard } from "lucide-react";

interface InfoPopupProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	keybindsEnabled: boolean;
	setKeybindsEnabled: React.Dispatch<React.SetStateAction<boolean>>;
}

const KEYS: { keys: string; desc: string }[] = [
	{ keys: "s", desc: "Add a string (vertical) slider" },
	{ keys: "S", desc: "Add a fret (horizontal) slider" },
	{ keys: "d", desc: "Remove a string (vertical) slider" },
	{ keys: "D", desc: "Remove a fret (horizontal) slider" },
	{ keys: "j / k", desc: "Add / remove strings" },
	{ keys: "h / l", desc: "Remove / add frets" },
	{ keys: "F", desc: "Enable scale detection mode" },
	{ keys: "Shift + ←/→", desc: "Move both slider handles together" },
	{ keys: "Ctrl + ←/→", desc: "Move both handles together (faster)" },
	{ keys: "Esc", desc: "Close popups / sidebars" },
];

export default function InfoPopup({
	open,
	setOpen,
	keybindsEnabled,
	setKeybindsEnabled,
}: InfoPopupProps) {
	const popupRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		function handleClickOutside(event: MouseEvent) {
			const target = event.target as Node;
			if (popupRef.current && !popupRef.current.contains(target)) {
				setOpen(false);
			}
		}
		document.addEventListener("mousedown", handleClickOutside);
		return () => document.removeEventListener("mousedown", handleClickOutside);
	}, [setOpen]);

	return (
		<AnimatePresence>
			{open && (
				<motion.div
					ref={popupRef}
					initial={{ opacity: 0, y: 20, scale: 0.95 }}
					animate={{ opacity: 1, y: 0, scale: 1 }}
					exit={{ opacity: 0, y: 20, scale: 0.95 }}
					transition={{ duration: 0.2 }}
					className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-white/85 dark:bg-zinc-900/85 backdrop-blur-xl border border-white/30 rounded-2xl p-5 shadow-2xl z-[70] w-80 text-black dark:text-white"
				>
					<div className="flex items-center gap-2 mb-3">
						<Keyboard size={20} />
						<h2 className="text-sm font-bold uppercase tracking-widest">
							Keybindings
						</h2>
					</div>

					<ul className="space-y-1.5 text-sm">
						{KEYS.map((item) => (
							<li key={item.keys} className="flex items-center gap-2">
								<kbd className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 border border-black/20 dark:border-white/20 text-xs font-mono min-w-[70px] text-center shrink-0">
									{item.keys}
								</kbd>
								<span className="text-black/70 dark:text-white/70">
									{item.desc}
								</span>
							</li>
						))}
					</ul>

					<button
						type="button"
						onClick={() => setKeybindsEnabled((prev) => !prev)}
						className={`mt-4 w-full px-3 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
							keybindsEnabled
								? "bg-red-500/20 text-red-600 dark:text-red-400 hover:bg-red-500/30"
								: "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/30"
						}`}
					>
						{keybindsEnabled ? "Disable all keybindings" : "Enable all keybindings"}
					</button>
				</motion.div>
			)}
		</AnimatePresence>
	);
}