"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    BookOpenText,
    ArrowBigLeft,
    ArrowBigRight,
    EyeClosed,
    Search,
    X,
} from "lucide-react";
import {
    notes,
    chords,
    getKeyShift,
    getNoteColor,
    getContrastingTextColor,
} from "../constants";

export interface ChordPopupProps {
    tuning: string[];
    strings: number;
    root?: string;
    mode?: string;
    setRoot?: (root: string) => void;
    setMode?: (mode: string) => void;
    isOpen?: boolean;
    setIsOpen?: (isOpen: boolean) => void;
    onClose?: () => void;
    onPreview?: (
        preview: { root: string; mode: string } | null,
    ) => void;
}

export default function ChordPopup({
    tuning,
    strings,
    root: controlledRoot,
    mode: controlledMode,
    setRoot,
    setMode,
    isOpen: controlledIsOpen,
    setIsOpen: controlledSetIsOpen,
    onClose,
    onPreview,
}: ChordPopupProps) {
    // =========================================================
    // MAIN POPUP STATE
    // =========================================================

    const [internalIsOpen, setInternalIsOpen] =
        useState(false);

    const isOpen =
        controlledIsOpen !== undefined
            ? controlledIsOpen
            : internalIsOpen;

    const setPopupIsOpen = (
        value:
            | boolean
            | ((prev: boolean) => boolean),
    ) => {
        const nextValue =
            typeof value === "function"
                ? value(isOpen)
                : value;

        if (controlledSetIsOpen) {
            controlledSetIsOpen(nextValue);
        } else {
            setInternalIsOpen(nextValue);
        }

        if (!nextValue) {
            onClose?.();
        }
    };

    const [chordRoot, setChordRoot] =
        useState<string>(
            (controlledRoot || "c").toLowerCase(),
        );

    const [selectedChordType, setSelectedChordType] =
        useState<string>(
            controlledMode || "major",
        );

    const [positionIndex, setPositionIndex] =
        useState<number>(0);

    // =========================================================
    // PREVIEW / PIN STATE
    // =========================================================

    const [isPinned, setIsPinned] =
        useState<boolean>(false);

    const [isHoveringEye, setIsHoveringEye] =
        useState<boolean>(false);

    const [previousState, setPreviousState] =
        useState<{
            root: string;
            mode: string;
            chordRoot: string;
            selectedChordType: string;
        } | null>(null);

    // =========================================================
    // SEARCH STATE
    // =========================================================

    const [isHoveringSearch, setIsHoveringSearch] =
        useState<boolean>(false);

    const [isSearchPinned, setIsSearchPinned] =
        useState<boolean>(false);

    const [searchQuery, setSearchQuery] =
        useState<string>("");

    /*
     * Index of the currently highlighted search result.
     *
     * 0 = first result.
     */
    const [highlightedIndex, setHighlightedIndex] =
        useState<number>(0);

    // =========================================================
    // REFS
    // =========================================================

    const popupRef =
        useRef<HTMLDivElement>(null);

    const iconRef =
        useRef<HTMLDivElement>(null);

    const searchButtonRef =
        useRef<HTMLButtonElement>(null);

    const searchPopupRef =
        useRef<HTMLDivElement>(null);

    const searchInputRef =
        useRef<HTMLInputElement>(null);

    // =========================================================
    // SEARCH VISIBILITY
    // =========================================================

    const isSearchVisible =
        isHoveringSearch ||
        isSearchPinned;

    /*
     * When the search popup is being used, dim
     * the original popup exactly like the eye preview.
     */
    const isSearchDimmingOriginal =
        isHoveringSearch ||
        isSearchPinned;

    // =========================================================
    // FULL CHORD DATABASE
    // =========================================================

    /*
     * Generate EVERY combination of:
     *
     *     root × chord type
     *
     * Example:
     *
     * C
     * Cm
     * Cmaj7
     * C7
     * Cdim
     * ...
     * C#
     * C#m
     * C#maj7
     * ...
     * G#m7
     * ...
     *
     * This is deliberately independent of the
     * currently selected root.
     */
    const allChordCombinations = useMemo(() => {
        return notes.flatMap((root) =>
            Object.keys(chords).map((mode) => {
                const normalizedRoot =
                    root.toLowerCase();

                const normalizedMode =
                    mode.toLowerCase();

                /*
                 * Display aliases.
                 *
                 * The actual `mode` remains untouched because
                 * that is the key used by `chords`.
                 */
                let suffix = mode;

                if (
                    normalizedMode ===
                    "major"
                ) {
                    suffix = "";
                } else if (
                    normalizedMode ===
                    "minor"
                ) {
                    suffix = "m";
                }

                const label =
                    `${root}${suffix}`;

                return {
                    root: normalizedRoot,
                    mode,
                    label,
                    searchText: [
                        label,
                        root,
                        mode,
                        `${root} ${mode}`,
                    ]
                        .join(" ")
                        .toLowerCase(),
                };
            }),
        );
    }, []);

    // =========================================================
    // SEARCH RESULTS
    // =========================================================

    /*
     * Intelligent search ranking.
     *
     * Exact:
     *     G#m7
     *
     * gets higher priority than:
     *     G#m7b5
     *
     * Root searches:
     *     G#
     *
     * return all G# chords.
     *
     * Mode searches:
     *     m7
     *
     * return every m7 chord.
     */
    const filteredChordCombinations =
        useMemo(() => {
            const query =
                searchQuery
                    .trim()
                    .toLowerCase()
                    .replace(/\s+/g, "");

            /*
             * Empty search:
             *
             * Don't render hundreds of items.
             * The first 50 are enough for quick browsing.
             */
            // if (!query) {
            //     return allChordCombinations.slice(
            //         0,
            //         50,
            //     );
            // }

            const scored =
                allChordCombinations
                    .map((chord) => {
                        const label =
                            chord.label
                                .toLowerCase()
                                .replace(
                                    /\s+/g,
                                    "",
                                );

                        const root =
                            chord.root
                                .toLowerCase()
                                .replace(
                                    /\s+/g,
                                    "",
                                );

                        const mode =
                            chord.mode
                                .toLowerCase()
                                .replace(
                                    /\s+/g,
                                    "",
                                );

                        let score = 0;

                        // Exact chord name
                        if (
                            label === query
                        ) {
                            score += 1000;
                        }

                        // Chord starts with query
                        if (
                            label.startsWith(
                                query,
                            )
                        ) {
                            score += 500;
                        }

                        // Exact root
                        if (
                            root === query
                        ) {
                            score += 400;
                        }

                        // Root starts with query
                        if (
                            root.startsWith(
                                query,
                            )
                        ) {
                            score += 300;
                        }

                        // Exact mode
                        if (
                            mode === query
                        ) {
                            score += 250;
                        }

                        // Mode starts with query
                        if (
                            mode.startsWith(
                                query,
                            )
                        ) {
                            score += 200;
                        }

                        // General substring
                        if (
                            chord.searchText.includes(
                                query,
                            )
                        ) {
                            score += 100;
                        }

                        return {
                            chord,
                            score,
                        };
                    })
                    .filter(
                        ({ score }) =>
                            score > 0,
                    )
                    .sort((a, b) => {
                        if (
                            b.score !==
                            a.score
                        ) {
                            return (
                                b.score -
                                a.score
                            );
                        }

                        return a.chord.label.localeCompare(
                            b.chord.label,
                        );
                    });

            return scored
                .slice(0, 50)
                .map(
                    ({ chord }) =>
                        chord,
                );
        }, [
            allChordCombinations,
            searchQuery,
        ]);

    // =========================================================
    // RESET HIGHLIGHT WHEN SEARCH CHANGES
    // =========================================================

    useEffect(() => {
        setHighlightedIndex(0);
    }, [searchQuery]);

    /*
     * Make sure highlightedIndex cannot become invalid
     * when filtering changes the number of results.
     */
    useEffect(() => {
        if (
            filteredChordCombinations.length ===
            0
        ) {
            setHighlightedIndex(0);
            return;
        }

        if (
            highlightedIndex >=
            filteredChordCombinations.length
        ) {
            setHighlightedIndex(0);
        }
    }, [
        filteredChordCombinations.length,
        highlightedIndex,
    ]);

    // =========================================================
    // SCROLL HIGHLIGHTED RESULT INTO VIEW
    // =========================================================

    useEffect(() => {
        if (!isSearchVisible) {
            return;
        }

        const option =
            document.getElementById(
                `chord-search-option-${highlightedIndex}`,
            );

        option?.scrollIntoView({
            block: "nearest",
        });
    }, [
        highlightedIndex,
        isSearchVisible,
    ]);

    // =========================================================
    // FOCUS SEARCH INPUT
    // =========================================================

    useEffect(() => {
        if (!isSearchVisible) {
            return;
        }

        requestAnimationFrame(() => {
            searchInputRef.current?.focus();
        });
    }, [isSearchVisible]);

    // =========================================================
    // CLOSE SEARCH
    // =========================================================

    const closeSearch = () => {
        setIsSearchPinned(false);
        setIsHoveringSearch(false);
        setSearchQuery("");
        setHighlightedIndex(0);
    };

    // =========================================================
    // SEARCH KEYBOARD NAVIGATION
    // =========================================================

    useEffect(() => {
        if (!isSearchVisible) {
            return;
        }

        const handleSearchKeyDown = (
            event: KeyboardEvent,
        ) => {
            /*
             * Escape should always close the search,
             * even if there are no results.
             */
            if (
                event.key === "Escape"
            ) {
                event.preventDefault();
                closeSearch();
                return;
            }

            /*
             * Nothing else to navigate when
             * there are no results.
             */
            if (
                filteredChordCombinations.length ===
                0
            ) {
                return;
            }

            switch (event.key) {
                case "ArrowDown": {
                    event.preventDefault();

                    setHighlightedIndex(
                        (current) =>
                            current + 1 >=
                            filteredChordCombinations.length
                                ? 0
                                : current + 1,
                    );

                    break;
                }

                case "ArrowUp": {
                    event.preventDefault();

                    setHighlightedIndex(
                        (current) =>
                            current - 1 < 0
                                ? filteredChordCombinations.length -
                                  1
                                : current - 1,
                    );

                    break;
                }

                case "Enter": {
                    event.preventDefault();

                    const selected =
                        filteredChordCombinations[
                            highlightedIndex
                        ];

                    if (selected) {
                        handleSearchChordSelect(
                            selected,
                        );
                    }

                    break;
                }

                default:
                    break;
            }
        };

        document.addEventListener(
            "keydown",
            handleSearchKeyDown,
        );

        return () => {
            document.removeEventListener(
                "keydown",
                handleSearchKeyDown,
            );
        };
    }, [
        isSearchVisible,
        filteredChordCombinations,
        highlightedIndex,
    ]);

    // =========================================================
    // SEARCH RESULT SELECTION
    // =========================================================

    const handleSearchChordSelect = (
        chord: {
            root: string;
            mode: string;
        },
    ) => {
        /*
         * Apply BOTH parts of the chord.
         */
        setChordRoot(chord.root);
        setSelectedChordType(
            chord.mode,
        );

        /*
         * Start at the first position.
         */
        setPositionIndex(0);

        /*
         * If the main popup is pinned,
         * commit immediately to the parent.
         */
        if (isPinned) {
            setRoot?.(chord.root);
            setMode?.(chord.mode);
        }

        /*
         * Return to the original popup.
         *
         * This removes the dimming immediately.
         */
        closeSearch();
    };

    // =========================================================
    // SEARCH MOUSE INTERACTION
    // =========================================================

    const handleSearchMouseEnter = () => {
        setIsHoveringSearch(true);
    };

    const handleSearchMouseLeave = () => {
        /*
         * If clicked/pinned, keep it open.
         */
        if (!isSearchPinned) {
            setIsHoveringSearch(false);
        }
    };

    const handleSearchClick = () => {
        setIsSearchPinned(
            (prev) => !prev,
        );

        /*
         * Keep it visible while moving
         * from button to popup.
         */
        setIsHoveringSearch(true);

        setSearchQuery("");
        setHighlightedIndex(0);
    };

    // =========================================================
    // OUTSIDE CLICK
    // =========================================================

    useEffect(() => {
        function handleClickOutside(
            event: MouseEvent,
        ) {
            const target =
                event.target as Node;

            if (
                iconRef.current?.contains(
                    target,
                )
            ) {
                return;
            }

            if (
                popupRef.current?.contains(
                    target,
                )
            ) {
                return;
            }

            if (
                searchButtonRef.current?.contains(
                    target,
                )
            ) {
                return;
            }

            if (
                searchPopupRef.current?.contains(
                    target,
                )
            ) {
                return;
            }

            closeSearch();
            setPopupIsOpen(false);
        }

        document.addEventListener(
            "mousedown",
            handleClickOutside,
        );

        return () => {
            document.removeEventListener(
                "mousedown",
                handleClickOutside,
            );
        };
    }, []);

    // =========================================================
    // CLOSE MAIN POPUP ON ESCAPE
    // =========================================================

    useEffect(() => {
        function handleEscape(event: KeyboardEvent) {
            if (event.key === "Escape" && isOpen) {
                setPopupIsOpen(false);
            }
        }
        document.addEventListener("keydown", handleEscape);
        return () => document.removeEventListener("keydown", handleEscape);
    }, [isOpen]);

    // =========================================================
    // RESET ON MAIN POPUP CLOSE
    // =========================================================

    useEffect(() => {
        if (!isOpen) {
            setIsHoveringEye(false);
            setIsHoveringSearch(false);
            setIsSearchPinned(false);
            setSearchQuery("");
            setHighlightedIndex(0);
            onPreview?.(null);
        }
    }, [isOpen, onPreview]);

    // =========================================================
    // EYE PREVIEW
    // =========================================================

    const handleEyeMouseEnter = () => {
        if (isPinned) {
            return;
        }

        setIsHoveringEye(true);

        setPreviousState({
            root:
                controlledRoot ||
                chordRoot,
            mode:
                controlledMode ||
                selectedChordType,
            chordRoot,
            selectedChordType,
        });

        onPreview?.({
            root: chordRoot,
            mode: selectedChordType,
        });
    };

    const handleEyeMouseLeave = () => {
        if (isPinned) {
            return;
        }

        setIsHoveringEye(false);

        onPreview?.(null);
    };

    // =========================================================
    // EYE CLICK / PIN
    // =========================================================

    const handleEyeClick = () => {
        const nextPinned =
            !isPinned;

        setIsPinned(nextPinned);

        if (nextPinned) {
            setRoot?.(chordRoot);
            setMode?.(
                selectedChordType,
            );

            onPreview?.(null);
            setIsHoveringEye(false);
        } else if (previousState) {
            setRoot?.(
                previousState.root,
            );

            setMode?.(
                previousState.mode,
            );

            setChordRoot(
                previousState.chordRoot,
            );

            setSelectedChordType(
                previousState.selectedChordType,
            );

            setPreviousState(null);
        }
    };

    // =========================================================
    // NORMAL CHORD SELECT OPTIONS
    // =========================================================

    const chordsByCount = useMemo(() => {
        return Object.entries(
            chords,
        ).reduce(
            (
                acc,
                [name, intervals],
            ) => {
                const count =
                    intervals.length;

                if (!acc[count]) {
                    acc[count] = [];
                }

                acc[count].push(name);

                return acc;
            },
            {} as Record<
                number,
                string[]
            >,
        );
    }, []);

    const sortedCounts =
        useMemo(() => {
            return Object.keys(
                chordsByCount,
            )
                .map(Number)
                .sort(
                    (a, b) =>
                        a - b,
                );
        }, [
            chordsByCount,
        ]);

    // =========================================================
    // CHORD CALCULATION
    // =========================================================

    const chordIntervals =
        useMemo(() => {
            return (
                chords[
                    selectedChordType
                ] || [0, 4, 7]
            );
        }, [
            selectedChordType,
        ]);

    const rootShift =
        getKeyShift(chordRoot);

    const chordSemis =
        useMemo(() => {
            return chordIntervals.map(
                (i) =>
                    (rootShift + i) %
                    12,
            );
        }, [
            rootShift,
            chordIntervals,
        ]);

    // =========================================================
    // FRET POSITIONS
    // =========================================================

    const positions = useMemo(() => {
        const validWindows: {
            start: number;
            end: number;
            notesOnStrings: (
                | number
                | null
            )[];
        }[] = [];

        const seenSignatures =
            new Set<string>();

        const rootPitch =
            chordSemis[0];

        for (
            let start = 0;
            start <= 12;
            start++
        ) {
            const end =
                start + 3;

            const stringNotes:
                (
                    | number
                    | null
                )[] =
                Array(
                    strings,
                ).fill(null);

            const presentNotes =
                new Set<number>();

            for (
                let s = 0;
                s < strings;
                s++
            ) {
                const stringNoteShift =
                    getKeyShift(
                        tuning[s],
                    );

                let bestFret:
                    | number
                    | null = null;

                let bestScore = -1;

                const openPitch =
                    stringNoteShift %
                    12;

                if (
                    chordSemis.includes(
                        openPitch,
                    )
                ) {
                    bestFret = 0;

                    bestScore =
                        openPitch ===
                        rootPitch
                            ? 3.5
                            : 2.5;
                }

                for (
                    let f = start;
                    f <= end;
                    f++
                ) {
                    if (f === 0) {
                        continue;
                    }

                    const notePitch =
                        (stringNoteShift +
                            f) %
                        12;

                    if (
                        chordSemis.includes(
                            notePitch,
                        )
                    ) {
                        let score = 1;

                        if (
                            notePitch ===
                            rootPitch
                        ) {
                            score = 3;
                        } else if (
                            notePitch ===
                            chordSemis[1]
                        ) {
                            score = 2;
                        } else if (
                            chordSemis.length >
                                2 &&
                            notePitch ===
                                chordSemis[2]
                        ) {
                            score = 1.5;
                        }

                        if (
                            score >
                            bestScore
                        ) {
                            bestScore =
                                score;
                            bestFret = f;
                        }
                    }
                }

                if (
                    bestFret !== null
                ) {
                    stringNotes[s] =
                        bestFret;
                }
            }

            for (
                let s = 0;
                s < strings;
                s++
            ) {
                if (
                    stringNotes[s] !==
                    null
                ) {
                    const pitch =
                        (getKeyShift(
                            tuning[s],
                        ) +
                            (stringNotes[
                                s
                            ] as number)) %
                        12;

                    if (
                        pitch ===
                        rootPitch
                    ) {
                        for (
                            let mutingS = 0;
                            mutingS < s;
                            mutingS++
                        ) {
                            stringNotes[
                                mutingS
                            ] = null;
                        }

                        break;
                    }
                }
            }

            stringNotes.forEach(
                (fret, s) => {
                    if (fret !== null) {
                        presentNotes.add(
                            (getKeyShift(
                                tuning[s],
                            ) +
                                fret) %
                                12,
                        );
                    }
                },
            );

            const hasRoot =
                presentNotes.has(
                    rootPitch,
                );

            const minRequiredNotes =
                Math.min(
                    chordSemis.length,
                    3,
                );

            if (
                hasRoot &&
                presentNotes.size >=
                    minRequiredNotes
            ) {
                const signature =
                    stringNotes.join(
                        ",",
                    );

                if (
                    !seenSignatures.has(
                        signature,
                    )
                ) {
                    seenSignatures.add(
                        signature,
                    );

                    const playedFrets =
                        stringNotes.filter(
                            (f) =>
                                f !==
                                    null &&
                                f !== 0,
                        ) as number[];

                    let displayStart =
                        1;

                    let displayEnd =
                        4;

                    if (
                        playedFrets.length >
                        0
                    ) {
                        const minF =
                            Math.min(
                                ...playedFrets,
                            );

                        const maxF =
                            Math.max(
                                ...playedFrets,
                            );

                        displayStart =
                            Math.max(
                                1,
                                minF - 1,
                            );

                        displayEnd =
                            Math.max(
                                displayStart +
                                    3,
                                maxF,
                            );
                    }

                    validWindows.push({
                        start: displayStart,
                        end: displayEnd,
                        notesOnStrings:
                            stringNotes,
                    });
                }
            }
        }

        if (
            validWindows.length ===
            0
        ) {
            validWindows.push({
                start: 1,
                end: 4,
                notesOnStrings:
                    Array(
                        strings,
                    ).fill(null),
            });
        }

        return validWindows;
    }, [
        chordSemis,
        tuning,
        strings,
    ]);

    useEffect(() => {
        if (
            positionIndex >=
            positions.length
        ) {
            setPositionIndex(0);
        }
    }, [
        positions.length,
        positionIndex,
    ]);

    const currentPos =
        positions[
            positionIndex
        ] || positions[0];

    const startFret =
        currentPos.start;

    const endFret =
        currentPos.end;

    const numFretsInView =
        endFret -
        startFret +
        1;

    // =========================================================
    // RENDER
    // =========================================================

    return (
        <>
            {/* =====================================================
                MAIN TRIGGER
            ====================================================== */}

            <div
                ref={iconRef}
                onClick={() =>
                    setPopupIsOpen(
                        (prev) => !prev,
                    )
                }
                aria-label="Toggle chord display"
                className="text-2xl cursor-pointer transition-transform duration-700 transform hover:text-gray-800 z-10"
            >
                <BookOpenText
                    size={36}
                />
            </div>

            <AnimatePresence>
                {isOpen && (
                    <>
                        {/* =================================================
                            SEARCH POPUP
                        ================================================== */}

                        <AnimatePresence>
                            {isSearchVisible && (
                                <motion.div
                                    ref={
                                        searchPopupRef
                                    }
                                    initial={{
                                        opacity: 0,
                                        y: 15,
                                        scale: 0.95,
                                    }}
                                    animate={{
                                        opacity: 1,
                                        y: 0,
                                        scale: 1,
                                    }}
                                    exit={{
                                        opacity: 0,
                                        y: 15,
                                        scale: 0.95,
                                    }}
                                    transition={{
                                        duration: 0.18,
                                    }}
                                    onMouseEnter={
                                        handleSearchMouseEnter
                                    }
                                    onMouseLeave={
                                        handleSearchMouseLeave
                                    }
                                    className="absolute bottom-[10rem] left-1/2 -translate-x-1/2 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-xl border border-white/30 rounded-2xl p-4 shadow-2xl z-[60] w-80 text-black dark:text-white"
                                >
                                    {/* Search input */}
                                    <div className="flex items-center gap-2 mb-3">
                                        <div className="relative flex-1">
                                            <Search
                                                size={
                                                    17
                                                }
                                                aria-hidden="true"
                                                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
                                            />

                                            <input
                                                ref={
                                                    searchInputRef
                                                }
                                                type="text"
                                                value={
                                                    searchQuery
                                                }
                                                onChange={(
                                                    e,
                                                ) =>
                                                    setSearchQuery(
                                                        e
                                                            .target
                                                            .value,
                                                    )
                                                }
                                                onKeyDown={(
                                                    e,
                                                ) => {
                                                    /*
                                                     * Keyboard navigation is
                                                     * handled globally above,
                                                     * so prevent the browser
                                                     * from doing anything weird
                                                     * with these keys here.
                                                     */
                                                    if (
                                                        [
                                                            "ArrowDown",
                                                            "ArrowUp",
                                                            "Enter",
                                                            "Escape",
                                                        ].includes(
                                                            e.key,
                                                        )
                                                    ) {
                                                        e.preventDefault();
                                                    }
                                                }}
                                                placeholder="Search chords..."
                                                aria-label="Search all chords"
                                                aria-controls="chord-search-results"
                                                aria-activedescendant={
                                                    filteredChordCombinations.length >
                                                    0
                                                        ? `chord-search-option-${highlightedIndex}`
                                                        : undefined
                                                }
                                                aria-autocomplete="list"
                                                autoComplete="off"
                                                className="w-full h-10 pl-9 pr-3 rounded-xl bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                                            />
                                        </div>

                                        <button
                                            type="button"
                                            onClick={
                                                closeSearch
                                            }
                                            aria-label="Close chord search"
                                            className="w-10 h-10 rounded-xl flex items-center justify-center bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 transition-colors cursor-pointer shrink-0"
                                        >
                                            <X
                                                size={
                                                    18
                                                }
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </div>

                                    {/* Search results */}
                                    <div
                                        id="chord-search-results"
                                        role="listbox"
                                        aria-label="Chord search results"
                                        className="max-h-72 overflow-y-auto pr-1 space-y-1"
                                    >
                                        {filteredChordCombinations.length >
                                        0 ? (
                                            filteredChordCombinations.map(
                                                (
                                                    chord,
                                                    index,
                                                ) => {
                                                    const isHighlighted =
                                                        index ===
                                                        highlightedIndex;

                                                    return (
                                                        <button
                                                            key={`${chord.root}-${chord.mode}`}
                                                            id={`chord-search-option-${index}`}
                                                            type="button"
                                                            role="option"
                                                            aria-selected={
                                                                isHighlighted
                                                            }
                                                            onMouseEnter={() => {
                                                                setHighlightedIndex(
                                                                    index,
                                                                );
                                                            }}
                                                            onClick={() =>
                                                                handleSearchChordSelect(
                                                                    chord,
                                                                )
                                                            }
                                                            className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                                                                isHighlighted
                                                                    ? "bg-blue-500/20 text-blue-700 dark:text-blue-300 ring-1 ring-blue-500/30"
                                                                    : "hover:bg-black/5 dark:hover:bg-white/10"
                                                            }`}
                                                        >
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="truncate font-semibold">
                                                                    {
                                                                        chord.label
                                                                    }
                                                                </span>

                                                                <span className="text-[10px] uppercase tracking-wide opacity-50 shrink-0">
                                                                    {
                                                                        chords[
                                                                            chord.mode
                                                                        ]
                                                                            .length
                                                                    }{" "}
                                                                    notes
                                                                </span>
                                                            </div>
                                                        </button>
                                                    );
                                                },
                                            )
                                        ) : (
                                            <div
                                                role="status"
                                                className="py-8 text-center text-sm text-gray-500 dark:text-gray-400"
                                            >
                                                No chords
                                                found
                                            </div>
                                        )}
                                    </div>

                                    {/* Footer */}
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* =================================================
                            ORIGINAL POPUP
                        ================================================== */}

                        <motion.div
                            ref={
                                popupRef
                            }
                            initial={{
                                opacity: 0,
                                y: 20,
                                scale: 0.95,
                            }}
                            animate={{
                                /*
                                 * Eye preview OR search:
                                 * dim the original popup.
                                 */
                                opacity:
                                    isHoveringEye ||
                                    isSearchDimmingOriginal
                                        ? 0.05
                                        : 1,
                                y: 0,
                                scale: 1,
                            }}
                            exit={{
                                opacity: 0,
                                y: 20,
                                scale: 0.95,
                            }}
                            transition={{
                                duration: 0.2,
                            }}
                            className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-white/85 dark:bg-zinc-900/85 backdrop-blur-xl border border-white/30 rounded-2xl p-5 shadow-2xl z-50 w-80 text-black dark:text-white flex flex-col items-center gap-3"
                        >
                            {/* =================================================
                                HEADER
                            ================================================== */}

                            <div className="flex w-full gap-2 items-center justify-between">
                                {/* Root */}
                                <select
                                    value={
                                        chordRoot
                                    }
                                    onChange={(
                                        e,
                                    ) => {
                                        setChordRoot(
                                            e
                                                .target
                                                .value,
                                        );

                                        setPositionIndex(
                                            0,
                                        );

                                        if (
                                            isPinned
                                        ) {
                                            setRoot?.(
                                                e
                                                    .target
                                                    .value,
                                            );
                                        }
                                    }}
                                    aria-label="Chord root"
                                    className="px-2.5 py-1.5 h-9 rounded-lg bg-white/50 dark:bg-black/50 border border-black/20 dark:border-white/20 text-sm font-bold focus:outline-none shrink-0"
                                >
                                    {notes.map(
                                        (
                                            n,
                                        ) => (
                                            <option
                                                key={
                                                    n
                                                }
                                                value={
                                                    n
                                                }
                                            >
                                                {n.toUpperCase()}
                                            </option>
                                        ),
                                    )}
                                </select>

                                {/* Chord type */}
                                <select
                                    value={
                                        selectedChordType
                                    }
                                    onChange={(
                                        e,
                                    ) => {
                                        setSelectedChordType(
                                            e
                                                .target
                                                .value,
                                        );

                                        setPositionIndex(
                                            0,
                                        );

                                        if (
                                            isPinned
                                        ) {
                                            setMode?.(
                                                e
                                                    .target
                                                    .value,
                                            );
                                        }
                                    }}
                                    aria-label="Chord type"
                                    className="px-3 py-1.5 h-9 rounded-lg bg-white/50 dark:bg-black/50 border border-black/20 dark:border-white/20 text-sm font-semibold flex-1 focus:outline-none truncate"
                                >
                                    {sortedCounts.map(
                                        (
                                            count,
                                        ) => (
                                            <optgroup
                                                key={
                                                    count
                                                }
                                                label={`${count} notes`}
                                            >
                                                {chordsByCount[
                                                    count
                                                ].map(
                                                    (
                                                        cName,
                                                    ) => (
                                                        <option
                                                            key={
                                                                cName
                                                            }
                                                            value={
                                                                cName
                                                            }
                                                        >
                                                            {
                                                                cName
                                                            }
                                                        </option>
                                                    ),
                                                )}
                                            </optgroup>
                                        ),
                                    )}
                                </select>

                                {/* Search */}
                                <button
                                    ref={
                                        searchButtonRef
                                    }
                                    type="button"
                                    onMouseEnter={
                                        handleSearchMouseEnter
                                    }
                                    onMouseLeave={
                                        handleSearchMouseLeave
                                    }
                                    onClick={
                                        handleSearchClick
                                    }
                                    aria-label="Search all chords"
                                    aria-expanded={
                                        isSearchVisible
                                    }
                                    aria-haspopup="listbox"
                                    className={`w-9 h-9 rounded-lg border border-black/20 dark:border-white/20 flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                                        isSearchVisible
                                            ? "bg-blue-500/30 border-blue-500 text-blue-600 dark:text-blue-400"
                                            : "bg-white/50 dark:bg-black/50 hover:bg-black/10 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300"
                                    }`}
                                >
                                    <Search
                                        size={
                                            18
                                        }
                                        aria-hidden="true"
                                    />
                                </button>

                                {/* Eye */}
                                <button
                                    onMouseEnter={
                                        handleEyeMouseEnter
                                    }
                                    onMouseLeave={
                                        handleEyeMouseLeave
                                    }
                                    onClick={
                                        handleEyeClick
                                    }
                                    type="button"
                                    aria-label="Toggle preview and pin"
                                    aria-pressed={
                                        isPinned
                                    }
                                    className={`w-9 h-9 rounded-lg border border-black/20 dark:border-white/20 flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                                        isPinned
                                            ? "bg-blue-500/30 border-blue-500 text-blue-600 dark:text-blue-400"
                                            : "bg-white/50 dark:bg-black/50 hover:bg-black/10 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300"
                                    }`}
                                >
                                    <EyeClosed
                                        size={
                                            18
                                        }
                                        aria-hidden="true"
                                    />
                                </button>
                            </div>

                            {/* =================================================
                                FRETBOARD
                            ================================================== */}

                            <div className="w-full bg-[#8c8e7b]/30 dark:bg-zinc-800/50 rounded-xl p-3 border border-black/10 dark:border-white/10 flex flex-col items-center">
                                {/* String labels */}
                                <div className="flex w-full mb-1 pl-6 gap-1">
                                    {Array.from(
                                        {
                                            length: strings,
                                        },
                                    ).map(
                                        (
                                            _,
                                            sIdx,
                                        ) => {
                                            const actualSIdx =
                                                strings -
                                                1 -
                                                sIdx;

                                            const note =
                                                tuning[
                                                    actualSIdx
                                                ];

                                            const playedFret =
                                                currentPos
                                                    .notesOnStrings[
                                                    actualSIdx
                                                ];

                                            const isMuted =
                                                playedFret ===
                                                null;

                                            const isNoteInChord =
                                                chordSemis.includes(
                                                    getKeyShift(
                                                        note,
                                                    ) %
                                                        12,
                                                );

                                            const textColor =
                                                isNoteInChord
                                                    ? getNoteColor(
                                                          note,
                                                          chordRoot,
                                                      )
                                                    : "#D1D5DB";

                                            return (
                                                <div
                                                    key={
                                                        sIdx
                                                    }
                                                    className={`h-7 flex-1 rounded-sm flex items-center justify-center text-xs font-bold shadow-sm transition-opacity ${
                                                        isMuted
                                                            ? "bg-gray-600/50 opacity-40"
                                                            : "bg-gray-700 opacity-100"
                                                    }`}
                                                    style={{
                                                        color: textColor,
                                                    }}
                                                >
                                                    {note.toUpperCase()}
                                                </div>
                                            );
                                        },
                                    )}
                                </div>

                                {/* Frets */}
                                <div className="relative w-full flex flex-col pl-6">
                                    <div className="h-1.5 w-full bg-black/80 dark:bg-white/80 mb-0.5 rounded-sm shadow-sm" />

                                    {Array.from(
                                        {
                                            length: numFretsInView,
                                        },
                                    ).map(
                                        (
                                            _,
                                            fretOffset,
                                        ) => {
                                            const actualFret =
                                                startFret +
                                                fretOffset;

                                            return (
                                                <div
                                                    key={
                                                        fretOffset
                                                    }
                                                    className="flex w-full h-8 border-b border-black/30 dark:border-white/30 relative"
                                                >
                                                    <span className="absolute -left-6 top-1/2 -translate-y-1/2 text-xs font-bold font-mono text-gray-700 dark:text-gray-300 w-6 text-center">
                                                        {
                                                            actualFret
                                                        }
                                                    </span>

                                                    {Array.from(
                                                        {
                                                            length: strings,
                                                        },
                                                    ).map(
                                                        (
                                                            _,
                                                            sIdx,
                                                        ) => {
                                                            const actualSIdx =
                                                                strings -
                                                                1 -
                                                                sIdx;

                                                            const playedFret =
                                                                currentPos
                                                                    .notesOnStrings[
                                                                    actualSIdx
                                                                ];

                                                            const isNoteHere =
                                                                playedFret ===
                                                                actualFret;

                                                            const stringNoteShift =
                                                                getKeyShift(
                                                                    tuning[
                                                                        actualSIdx
                                                                    ],
                                                                );

                                                            const noteName =
                                                                notes[
                                                                    (stringNoteShift +
                                                                        actualFret) %
                                                                        12
                                                                ];

                                                            const bgColor =
                                                                isNoteHere
                                                                    ? getNoteColor(
                                                                          noteName,
                                                                          chordRoot,
                                                                      )
                                                                    : "transparent";

                                                            const textColor =
                                                                isNoteHere
                                                                    ? getContrastingTextColor(
                                                                          bgColor,
                                                                      )
                                                                    : "transparent";

                                                            return (
                                                                <div
                                                                    key={
                                                                        sIdx
                                                                    }
                                                                    className="flex-1 flex items-center justify-center border-r border-black/20 dark:border-white/20 last:border-r-0 relative"
                                                                >
                                                                    {isNoteHere && (
                                                                        <div
                                                                            className="rounded-full h-5 w-5 text-xs font-normal flex items-center justify-center z-10 shadow-md"
                                                                            style={{
                                                                                backgroundColor:
                                                                                    bgColor,
                                                                                color: textColor,
                                                                            }}
                                                                        >
                                                                            {
                                                                                noteName
                                                                            }
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        },
                                                    )}
                                                </div>
                                            );
                                        },
                                    )}
                                </div>
                            </div>

                            {/* =================================================
                                POSITION NAVIGATION
                            ================================================== */}

                            <div className="flex items-center justify-center gap-3 bg-black/5 dark:bg-white/5 py-2 px-4 rounded-xl w-full">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setPositionIndex(
                                            (p) =>
                                                (p -
                                                    1 +
                                                    positions.length) %
                                                positions.length,
                                        )
                                    }
                                    className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer disabled:opacity-50"
                                    aria-label="Previous chord position"
                                    disabled={
                                        positions.length <=
                                        1
                                    }
                                >
                                    <ArrowBigLeft
                                        size={
                                            24
                                        }
                                        aria-hidden="true"
                                    />
                                </button>

                                <span
                                    className="text-sm font-semibold tracking-wide font-mono min-w-[90px] text-center"
                                    aria-live="polite"
                                >
                                    Pos{" "}
                                    <span className="text-base font-black">
                                        {
                                            positionIndex +
                                            1
                                        }
                                    </span>{" "}
                                    /{" "}
                                    {
                                        positions.length
                                    }
                                </span>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setPositionIndex(
                                            (p) =>
                                                (p +
                                                    1) %
                                                positions.length,
                                        )
                                    }
                                    className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer disabled:opacity-50"
                                    aria-label="Next chord position"
                                    disabled={
                                        positions.length <=
                                        1
                                    }
                                >
                                    <ArrowBigRight
                                        size={
                                            24
                                        }
                                        aria-hidden="true"
                                    />
                                </button>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </>
    );
}

