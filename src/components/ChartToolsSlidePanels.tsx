import React, { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Lock, Minus, Plus, RotateCcw, Unlock, X } from 'lucide-react';
import {
  ALL_INDICATORS_LIST,
  DRAWING_TOOLS_LIST,
  OSCILLATOR_INDICATORS_LIST,
  TOOL_COLOR_SWATCHES,
  TREND_INDICATORS_LIST,
  getDrawingLabel,
} from '../data/chartTools';
import {
  ChartDrawing,
  ChartIndicator,
  DrawingLineStyle,
  DrawingToolType,
  IndicatorType,
} from '../types/trading';
import { MobileBottomNav, MobileNavKey } from './MobileBottomNav';

interface DrawingsSlidePanelProps {
  drawings: ChartDrawing[];
  selectedDrawing: ChartDrawing | null;
  activePlacementTool: DrawingToolType | 'none';
  onSelectToolToPlace: (tool: DrawingToolType) => void;
  onActivateManualDraw: (tool: DrawingToolType) => void;
  onUpdateDrawing: (id: string, patch: Partial<ChartDrawing>) => void;
  onDeleteDrawing: (id: string) => void;
  onDeleteAllDrawings: () => void;
  onBackToList: () => void;
  onClose: () => void;
  onMobileNavSelect?: (key: MobileNavKey) => void;
}

export const DrawingsSlidePanel: React.FC<DrawingsSlidePanelProps> = ({
  drawings,
  selectedDrawing,
  activePlacementTool,
  onSelectToolToPlace,
  onActivateManualDraw,
  onUpdateDrawing,
  onDeleteDrawing,
  onDeleteAllDrawings,
  onBackToList,
  onClose,
  onMobileNavSelect,
}) => {
  const [paletteOpen, setPaletteOpen] = useState(true);

  if (selectedDrawing) {
    const label = getDrawingLabel(selectedDrawing.type);
    const widthPct = ((Math.min(5, Math.max(1, selectedDrawing.lineWidth || 1)) - 1) / 4) * 100;
    const curStyle: DrawingLineStyle = selectedDrawing.lineStyle ?? 'solid';

    return (
      <div className="slide-panel-120fps fixed md:static inset-0 md:inset-auto w-full md:w-[264px] h-full bg-[#212534] md:border-r md:border-[#2C3144] flex flex-col justify-between shrink-0 z-40 md:z-30 shadow-2xl select-none">
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto dark-scroll">
          {/* Header: < Drawings + X */}
          <div className="px-4 pt-4 pb-3 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onBackToList}
              className="flex items-center gap-1.5 text-[14px] font-bold text-[#DCE2F2] hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 text-[#8E96B0]" />
              <span>Drawings</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Drawings panel"
              className="text-[#7D859F] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-4 pt-1 pb-4 flex flex-col gap-4">
            {/* Drawing Name */}
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[16px] font-bold text-white leading-tight">{label}</h3>
              <button
                type="button"
                onClick={() =>
                  onUpdateDrawing(selectedDrawing.id, { locked: !selectedDrawing.locked })
                }
                title={selectedDrawing.locked ? 'Unlock position' : 'Lock position'}
                className={`p-1.5 rounded-[4px] border cursor-pointer transition-colors ${
                  selectedDrawing.locked
                    ? 'bg-[#0095FF]/20 border-[#0095FF] text-[#269BFF]'
                    : 'bg-[#282D3F] border-[#353C54] text-[#8E96B0] hover:text-white'
                }`}
              >
                {selectedDrawing.locked ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Color Preview Box + Thickness Slider (1px..5px) */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPaletteOpen((v) => !v)}
                aria-label="Toggle color palette"
                className="w-[30px] h-[30px] rounded-[4px] border border-white/15 shrink-0 cursor-pointer shadow-sm"
                style={{ backgroundColor: selectedDrawing.color }}
              />
              <div className="flex-1 flex items-center gap-2.5">
                <div className="relative flex-1 h-[18px] flex items-center">
                  <div className="w-full h-[2px] bg-[#363C52] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0095FF]"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[13px] h-[13px] rounded-full bg-white border-[2px] border-[#0095FF] shadow pointer-events-none"
                    style={{ left: `${widthPct}%` }}
                  />
                  <input
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={selectedDrawing.lineWidth || 1}
                    onChange={(e) =>
                      onUpdateDrawing(selectedDrawing.id, {
                        lineWidth: Number(e.target.value),
                      })
                    }
                    aria-label="Line thickness"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
                <span className="text-[12px] font-semibold text-[#D6DBE8] tabular-nums w-[24px] text-right">
                  {selectedDrawing.lineWidth || 1}px
                </span>
              </div>
            </div>

            {/* 10 Color Swatches Grid matching Screenshot_2026-12-15_092940 */}
            {paletteOpen && (
              <div className="bg-[#292E40] border border-[#353B52] rounded-[6px] p-2.5 grid grid-cols-5 gap-2 shadow-lg">
                {TOOL_COLOR_SWATCHES.map((hex) => {
                  const active = selectedDrawing.color.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onUpdateDrawing(selectedDrawing.id, { color: hex })}
                      aria-label={`Select color ${hex}`}
                      className="h-[28px] rounded-[4px] flex items-center justify-center cursor-pointer transition-transform hover:scale-105 border border-black/15"
                      style={{ backgroundColor: hex }}
                    >
                      {active && <Check className="w-4 h-4 text-white stroke-[3]" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Line Style Selector */}
            <div className="flex flex-col gap-1.5 pt-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6D7692]">
                Line style
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['solid', 'dashed', 'dotted'] as DrawingLineStyle[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onUpdateDrawing(selectedDrawing.id, { lineStyle: st })}
                    className={`h-[28px] rounded-[4px] border flex items-center justify-center cursor-pointer transition-colors ${
                      curStyle === st
                        ? 'bg-[#2C3650] border-[#0095FF] text-white'
                        : 'bg-[#1D2130] border-[#31374B] text-[#8D95AF] hover:text-white'
                    }`}
                    title={st}
                  >
                    <span
                      className="w-7 border-b-2 border-current"
                      style={{
                        borderBottomStyle: st,
                      }}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Manual Draw by Click */}
            <button
              type="button"
              onClick={() => onActivateManualDraw(selectedDrawing.type)}
              className="h-[32px] rounded-[4px] bg-[#282D3F] hover:bg-[#32384E] border border-[#363D55] text-[11.5px] font-semibold text-[#C6CDE0] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Draw another by click on chart</span>
            </button>
          </div>
        </div>

        {/* Bottom Delete Button */}
        <div className="p-3.5 border-t border-[#2A2F42] shrink-0">
          <button
            type="button"
            onClick={() => onDeleteDrawing(selectedDrawing.id)}
            className="w-full h-[42px] md:h-[38px] rounded-[6px] md:rounded-[5px] bg-[#2D3244] hover:bg-[#383E54] flex items-center justify-center gap-2 text-[#E45448] text-[14px] md:text-[13px] font-bold cursor-pointer transition-colors"
          >
            <img
              src="/assets/icons/tool_trash_red.png"
              alt="Delete"
              className="w-[13px] h-[15px] md:w-[12px] md:h-[14px] object-contain"
            />
            <span>Delete</span>
          </button>
        </div>
        {onMobileNavSelect && (
          <MobileBottomNav
            activeSection="trade"
            onSelect={(key) => {
              onClose();
              onMobileNavSelect(key);
            }}
          />
        )}
      </div>
    );
  }

  // Drawings List View (matching desktop & mobile IMG_0303)
  return (
    <div className="slide-panel-120fps fixed md:static inset-0 md:inset-auto w-full md:w-[264px] h-full bg-[#1C1F2D] md:bg-[#212534] md:border-r md:border-[#2C3144] flex flex-col justify-between shrink-0 z-40 md:z-30 shadow-2xl select-none">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 md:pb-2 flex items-center justify-between shrink-0">
        <h2 className="text-[20px] md:text-[17px] font-bold text-white">Drawings</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Drawings panel"
          className="text-[#7D859F] hover:text-white cursor-pointer p-1 -mr-1"
        >
          <X className="w-5 h-5 md:w-4 md:h-4" />
        </button>
      </div>

      {/* Scrollable 23 Drawings List */}
      <div className="flex-1 min-h-0 overflow-y-auto dark-scroll pb-2">
        <div className="px-4 py-2 md:py-1.5 text-[11px] md:text-[10px] font-bold tracking-[0.06em] uppercase text-[#666F8C]">
          DRAWINGS
        </div>
        <div className="flex flex-col">
          {DRAWING_TOOLS_LIST.map((tool) => {
            const count = drawings.filter((d) => d.type === tool.type).length;
            const isPlacing = activePlacementTool === tool.type;
            return (
              <button
                key={tool.type}
                type="button"
                onClick={() => onSelectToolToPlace(tool.type)}
                className={`px-4 h-[44px] md:h-[33px] flex items-center justify-between text-left transition-colors cursor-pointer ${
                  isPlacing
                    ? 'bg-[#2C3650] text-white'
                    : 'text-[#DCE2F2] hover:bg-[#272C3F] hover:text-white'
                }`}
              >
                <span className="text-[15px] md:text-[12.5px] font-semibold truncate">{tool.label}</span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {count > 0 && (
                    <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0095FF]/20 text-[#269BFF] text-[10px] font-bold tabular-nums">
                      {count}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 md:w-3.5 md:h-3.5 text-[#666F8C]" />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Delete All Button */}
      <div className="p-3.5 md:border-t md:border-[#2A2F42] shrink-0">
        <button
          type="button"
          onClick={onDeleteAllDrawings}
          disabled={drawings.length === 0}
          className="w-full h-[44px] md:h-[38px] rounded-[6px] md:rounded-[5px] bg-[#2D3244] hover:bg-[#383E54] disabled:opacity-60 md:disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-[#E45448] text-[14.5px] md:text-[13px] font-bold cursor-pointer transition-colors"
        >
          <img
            src="/assets/icons/tool_trash_red.png"
            alt="Delete all"
            className="w-[13px] h-[15px] md:w-[12px] md:h-[14px] object-contain"
          />
          <span>Delete all</span>
        </button>
      </div>
      {onMobileNavSelect && (
        <MobileBottomNav
          activeSection="trade"
          onSelect={(key) => {
            onClose();
            onMobileNavSelect(key);
          }}
        />
      )}
    </div>
  );
};

interface IndicatorsSlidePanelProps {
  indicators: ChartIndicator[];
  selectedIndicator: ChartIndicator | null;
  onAddIndicator: (type: IndicatorType) => void;
  onUpdateIndicator: (id: string, patch: Partial<ChartIndicator>) => void;
  onDeleteIndicator: (id: string) => void;
  onDeleteAllIndicators: () => void;
  onBackToList: () => void;
  onClose: () => void;
  onMobileNavSelect?: (key: MobileNavKey) => void;
}

export const IndicatorsSlidePanel: React.FC<IndicatorsSlidePanelProps> = ({
  indicators,
  selectedIndicator,
  onAddIndicator,
  onUpdateIndicator,
  onDeleteIndicator,
  onDeleteAllIndicators,
  onBackToList,
  onClose,
  onMobileNavSelect,
}) => {
  const [paletteOpen, setPaletteOpen] = useState(true);

  if (selectedIndicator) {
    const def = ALL_INDICATORS_LIST.find((d) => d.type === selectedIndicator.type);
    const widthPct = ((Math.min(5, Math.max(1, selectedIndicator.lineWidth || 2)) - 1) / 4) * 100;

    return (
      <div className="slide-panel-120fps fixed md:static inset-0 md:inset-auto w-full md:w-[264px] h-full bg-[#212534] md:border-r md:border-[#2C3144] flex flex-col justify-between shrink-0 z-40 md:z-30 shadow-2xl select-none">
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto dark-scroll">
          {/* Header */}
          <div className="px-4 pt-4 pb-3 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onBackToList}
              className="flex items-center gap-1.5 text-[14px] font-bold text-[#DCE2F2] hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 text-[#8E96B0]" />
              <span>Indicators</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Indicators panel"
              className="text-[#7D859F] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-4 pt-1 pb-4 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[16px] font-bold text-white leading-tight">
                {selectedIndicator.name}
              </h3>
              <button
                type="button"
                onClick={() =>
                  onUpdateIndicator(selectedIndicator.id, { locked: !selectedIndicator.locked })
                }
                title={selectedIndicator.locked ? 'Unlock indicator' : 'Lock indicator'}
                className={`p-1.5 rounded-[4px] border cursor-pointer transition-colors ${
                  selectedIndicator.locked
                    ? 'bg-[#0095FF]/20 border-[#0095FF] text-[#269BFF]'
                    : 'bg-[#282D3F] border-[#353C54] text-[#8E96B0] hover:text-white'
                }`}
              >
                {selectedIndicator.locked ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Period / Parameters */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#7A829C]">
                  {def?.paramLabel ?? 'Period'}
                </span>
                <div className="h-[32px] bg-[#1A1E2B] border border-[#32384E] rounded-[4px] flex items-center justify-between px-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateIndicator(selectedIndicator.id, {
                        period: Math.max(2, selectedIndicator.period - 1),
                      })
                    }
                    className="w-5 h-5 rounded bg-[#292E40] text-[#B8C0D6] hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-[12.5px] font-bold text-white tabular-nums">
                    {selectedIndicator.period}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateIndicator(selectedIndicator.id, {
                        period: Math.min(200, selectedIndicator.period + 1),
                      })
                    }
                    className="w-5 h-5 rounded bg-[#292E40] text-[#B8C0D6] hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {selectedIndicator.period2 !== undefined && (
                <div className="flex flex-col gap-1">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#7A829C]">
                    {def?.param2Label ?? 'Period 2'}
                  </span>
                  <div className="h-[32px] bg-[#1A1E2B] border border-[#32384E] rounded-[4px] flex items-center justify-between px-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateIndicator(selectedIndicator.id, {
                          period2: Math.max(2, (selectedIndicator.period2 ?? 26) - 1),
                        })
                      }
                      className="w-5 h-5 rounded bg-[#292E40] text-[#B8C0D6] hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-[12.5px] font-bold text-white tabular-nums">
                      {selectedIndicator.period2}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateIndicator(selectedIndicator.id, {
                          period2: Math.min(200, (selectedIndicator.period2 ?? 26) + 1),
                        })
                      }
                      className="w-5 h-5 rounded bg-[#292E40] text-[#B8C0D6] hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}

              {selectedIndicator.period3 !== undefined && (
                <div className="flex flex-col gap-1">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#7A829C]">
                    {def?.param3Label ?? 'Signal'}
                  </span>
                  <div className="h-[32px] bg-[#1A1E2B] border border-[#32384E] rounded-[4px] flex items-center justify-between px-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateIndicator(selectedIndicator.id, {
                          period3: Math.max(2, (selectedIndicator.period3 ?? 9) - 1),
                        })
                      }
                      className="w-5 h-5 rounded bg-[#292E40] text-[#B8C0D6] hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-[12.5px] font-bold text-white tabular-nums">
                      {selectedIndicator.period3}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateIndicator(selectedIndicator.id, {
                          period3: Math.min(200, (selectedIndicator.period3 ?? 9) + 1),
                        })
                      }
                      className="w-5 h-5 rounded bg-[#292E40] text-[#B8C0D6] hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}

              {selectedIndicator.multiplier !== undefined && (
                <div className="flex flex-col gap-1">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#7A829C]">
                    {def?.multLabel ?? 'Factor'}
                  </span>
                  <div className="h-[32px] bg-[#1A1E2B] border border-[#32384E] rounded-[4px] flex items-center justify-between px-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const step = (selectedIndicator.multiplier ?? 1) < 0.2 ? 0.01 : 0.25;
                        onUpdateIndicator(selectedIndicator.id, {
                          multiplier: Number(
                            Math.max(step, (selectedIndicator.multiplier ?? 1) - step).toFixed(2)
                          ),
                        });
                      }}
                      className="w-5 h-5 rounded bg-[#292E40] text-[#B8C0D6] hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-[12.5px] font-bold text-white tabular-nums">
                      {selectedIndicator.multiplier}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const step = (selectedIndicator.multiplier ?? 1) < 0.2 ? 0.01 : 0.25;
                        onUpdateIndicator(selectedIndicator.id, {
                          multiplier: Number(
                            Math.min(10, (selectedIndicator.multiplier ?? 1) + step).toFixed(2)
                          ),
                        });
                      }}
                      className="w-5 h-5 rounded bg-[#292E40] text-[#B8C0D6] hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Color Preview Box + Thickness Slider (1px..5px) */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPaletteOpen((v) => !v)}
                aria-label="Toggle indicator color palette"
                className="w-[30px] h-[30px] rounded-[4px] border border-white/15 shrink-0 cursor-pointer shadow-sm"
                style={{ backgroundColor: selectedIndicator.color }}
              />
              <div className="flex-1 flex items-center gap-2.5">
                <div className="relative flex-1 h-[18px] flex items-center">
                  <div className="w-full h-[2px] bg-[#363C52] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0095FF]"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[13px] h-[13px] rounded-full bg-white border-[2px] border-[#0095FF] shadow pointer-events-none"
                    style={{ left: `${widthPct}%` }}
                  />
                  <input
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={selectedIndicator.lineWidth || 2}
                    onChange={(e) =>
                      onUpdateIndicator(selectedIndicator.id, {
                        lineWidth: Number(e.target.value),
                      })
                    }
                    aria-label="Indicator line thickness"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
                <span className="text-[12px] font-semibold text-[#D6DBE8] tabular-nums w-[24px] text-right">
                  {selectedIndicator.lineWidth || 2}px
                </span>
              </div>
            </div>

            {/* Color Swatches */}
            {paletteOpen && (
              <div className="bg-[#292E40] border border-[#353B52] rounded-[6px] p-2.5 grid grid-cols-5 gap-2 shadow-lg">
                {TOOL_COLOR_SWATCHES.map((hex) => {
                  const active = selectedIndicator.color.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onUpdateIndicator(selectedIndicator.id, { color: hex })}
                      aria-label={`Select indicator color ${hex}`}
                      className="h-[28px] rounded-[4px] flex items-center justify-center cursor-pointer transition-transform hover:scale-105 border border-black/15"
                      style={{ backgroundColor: hex }}
                    >
                      {active && <Check className="w-4 h-4 text-white stroke-[3]" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Shift / Position Adjustments (Synced with 120 FPS Canvas Dragging) */}
            <div className="bg-[#1C202E] border border-[#2D3347] rounded-[6px] p-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#7A829C]">
                  Chart Position Offset
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateIndicator(selectedIndicator.id, {
                      priceOffset: 0,
                      barOffset: 0,
                    })
                  }
                  className="text-[10.5px] font-bold text-[#0095FF] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
              <div className="flex items-center justify-between text-[11.5px] text-[#AEB6CC]">
                <span>Horizontal shift (bars)</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateIndicator(selectedIndicator.id, {
                        barOffset: (selectedIndicator.barOffset ?? 0) - 1,
                      })
                    }
                    className="w-5 h-5 rounded bg-[#292E40] hover:bg-[#343B52] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-7 text-center font-bold text-white tabular-nums">
                    {selectedIndicator.barOffset ?? 0}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateIndicator(selectedIndicator.id, {
                        barOffset: (selectedIndicator.barOffset ?? 0) + 1,
                      })
                    }
                    className="w-5 h-5 rounded bg-[#292E40] hover:bg-[#343B52] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="text-[10.5px] text-[#6E7794]">
                Drag the indicator line directly on the chart to move up, down, left, or right smoothly.
              </div>
            </div>
          </div>
        </div>

        {/* Delete Button */}
        <div className="p-3.5 border-t border-[#2A2F42] shrink-0">
          <button
            type="button"
            onClick={() => onDeleteIndicator(selectedIndicator.id)}
            className="w-full h-[42px] md:h-[38px] rounded-[6px] md:rounded-[5px] bg-[#2D3244] hover:bg-[#383E54] flex items-center justify-center gap-2 text-[#E45448] text-[14px] md:text-[13px] font-bold cursor-pointer transition-colors"
          >
            <img
              src="/assets/icons/tool_trash_red.png"
              alt="Delete"
              className="w-[13px] h-[15px] md:w-[12px] md:h-[14px] object-contain"
            />
            <span>Delete</span>
          </button>
        </div>
        {onMobileNavSelect && (
          <MobileBottomNav
            activeSection="trade"
            onSelect={(key) => {
              onClose();
              onMobileNavSelect(key);
            }}
          />
        )}
      </div>
    );
  }

  // Indicators List View (matching desktop & mobile IMG_0305)
  return (
    <div className="slide-panel-120fps fixed md:static inset-0 md:inset-auto w-full md:w-[264px] h-full bg-[#1C1F2D] md:bg-[#212534] md:border-r md:border-[#2C3144] flex flex-col justify-between shrink-0 z-40 md:z-30 shadow-2xl select-none">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 md:pb-2 flex items-center justify-between shrink-0">
        <h2 className="text-[20px] md:text-[17px] font-bold text-white">Indicators</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Indicators panel"
          className="text-[#7D859F] hover:text-white cursor-pointer p-1 -mr-1"
        >
          <X className="w-5 h-5 md:w-4 md:h-4" />
        </button>
      </div>

      {/* Scrollable Trend Indicators & Oscillators */}
      <div className="flex-1 min-h-0 overflow-y-auto dark-scroll pb-2">
        <div className="px-4 pt-1 pb-2 md:pb-1.5 text-[11px] md:text-[10px] font-bold tracking-[0.06em] uppercase text-[#666F8C]">
          TREND INDICATORS
        </div>
        <div className="flex flex-col">
          {TREND_INDICATORS_LIST.map((ind) => {
            const count = indicators.filter((x) => x.type === ind.type).length;
            return (
              <button
                key={ind.type}
                type="button"
                onClick={() => onAddIndicator(ind.type)}
                className="px-4 h-[44px] md:h-[33px] flex items-center justify-between text-left text-[#DCE2F2] hover:bg-[#272C3F] hover:text-white transition-colors cursor-pointer"
              >
                <span className="text-[15px] md:text-[12.5px] font-semibold truncate">{ind.label}</span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {count > 0 && (
                    <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0095FF]/20 text-[#269BFF] text-[10px] font-bold tabular-nums">
                      {count}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 md:w-3.5 md:h-3.5 text-[#666F8C]" />
                </span>
              </button>
            );
          })}
        </div>

        <div className="px-4 pt-5 md:pt-4 pb-2 md:pb-1.5 text-[11px] md:text-[10px] font-bold tracking-[0.06em] uppercase text-[#666F8C]">
          OSCILLATORS
        </div>
        <div className="flex flex-col">
          {OSCILLATOR_INDICATORS_LIST.map((ind) => {
            const count = indicators.filter((x) => x.type === ind.type).length;
            return (
              <button
                key={ind.type}
                type="button"
                onClick={() => onAddIndicator(ind.type)}
                className="px-4 h-[44px] md:h-[33px] flex items-center justify-between text-left text-[#DCE2F2] hover:bg-[#272C3F] hover:text-white transition-colors cursor-pointer"
              >
                <span className="text-[15px] md:text-[12.5px] font-semibold truncate">{ind.label}</span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {count > 0 && (
                    <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0095FF]/20 text-[#269BFF] text-[10px] font-bold tabular-nums">
                      {count}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 md:w-3.5 md:h-3.5 text-[#666F8C]" />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Delete All Button */}
      <div className="p-3.5 md:border-t md:border-[#2A2F42] shrink-0">
        <button
          type="button"
          onClick={onDeleteAllIndicators}
          disabled={indicators.length === 0}
          className="w-full h-[44px] md:h-[38px] rounded-[6px] md:rounded-[5px] bg-[#2D3244] hover:bg-[#383E54] disabled:opacity-60 md:disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-[#E45448] text-[14.5px] md:text-[13px] font-bold cursor-pointer transition-colors"
        >
          <img
            src="/assets/icons/tool_trash_red.png"
            alt="Delete all"
            className="w-[13px] h-[15px] md:w-[12px] md:h-[14px] object-contain"
          />
          <span>Delete all</span>
        </button>
      </div>
      {onMobileNavSelect && (
        <MobileBottomNav
          activeSection="trade"
          onSelect={(key) => {
            onClose();
            onMobileNavSelect(key);
          }}
        />
      )}
    </div>
  );
};
