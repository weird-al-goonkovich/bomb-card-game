import React, { useState } from 'react';
import { getDefaultServerUrl } from '../socket';
import { audioEngine, type MixerSettings } from '../audio/AudioEngine';
import { useDragContext } from '../context/DragContext';

interface SettingsModalProps {
  currentUrl: string;
  crtEnabled: boolean;
  lowVfx: boolean;
  onToggleCrt: (enabled: boolean) => void;
  onToggleLowVfx: (enabled: boolean) => void;
  onSave: (nextUrl: string | null) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  currentUrl,
  crtEnabled,
  lowVfx,
  onToggleCrt,
  onToggleLowVfx,
  onSave,
  onClose,
}) => {
  const [urlInput, setUrlInput] = useState(currentUrl);
  const [testStatus, setTestStatus] = useState<string | null>(null);
  const [mixer, setMixer] = useState<MixerSettings>(() =>
    audioEngine.getSettings()
  );
  const { pixelCursorEnabled, setPixelCursorEnabled } = useDragContext();
  const defaultUrl = getDefaultServerUrl();

  const updateMixer = (patch: Partial<MixerSettings>) => {
    const next = audioEngine.updateSettings(patch);
    setMixer(next);
  };

  const handleTest = async () => {
    const target = urlInput.trim().replace(/\/+$/, '');
    if (!target) return;
    setTestStatus('TESTING...');
    try {
      const res = await fetch(`${target}/health`);
      if (res.ok) setTestStatus('ONLINE (200 OK)');
      else setTestStatus(`HTTP ${res.status}`);
    } catch {
      setTestStatus('UNREACHABLE');
    }
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 p-4">
      <div className="pixel-panel max-h-[92vh] w-full max-w-lg overflow-y-auto p-5">
        <div className="flex items-center justify-between border-b-2 border-[#2B2B3D] pb-3">
          <h2 className="font-pixel text-xs text-[#00F0FF]">
            AUDIO MIXER, VFX &amp; SERVER
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn bg-[#101016] px-2.5 py-1 text-[9px] text-[#FF2A55]"
          >
            X
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* 3-Slider Retro Audio Mixer */}
          <div className="space-y-3 border-2 border-[#232333] bg-[#0D0D14] p-3">
            <div className="flex items-center justify-between">
              <span className="font-pixel text-[9px] text-[#FFD700]">
                AUDIO MIXER
              </span>
              <button
                type="button"
                onClick={() => updateMixer({ muted: !mixer.muted })}
                className={`pixel-btn bg-[#101016] px-2.5 py-1 text-[8px] ${
                  mixer.muted ? 'text-[#FF2A55]' : 'text-[#39FF14]'
                }`}
              >
                {mixer.muted ? 'MUTED' : 'AUDIO ON'}
              </button>
            </div>

            {(
              [
                ['master', 'MASTER VOLUME', '#00F0FF'],
                ['music', 'MUSIC VOLUME', '#D946EF'],
                ['sfx', 'SFX VOLUME', '#39FF14'],
              ] as const
            ).map(([key, label, color]) => (
              <div key={key} className="space-y-1">
                <div className="flex justify-between font-pixel text-[8px]">
                  <span style={{ color }}>{label}</span>
                  <span className="text-white">{mixer[key]}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={mixer[key]}
                  onChange={(e) => {
                    updateMixer({ [key]: Number(e.target.value), muted: false });
                    if (key === 'sfx') audioEngine.hoverTick();
                  }}
                  className="w-full accent-[#00F0FF]"
                />
              </div>
            ))}
          </div>

          {/* Visual Performance Toggles */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onToggleCrt(!crtEnabled)}
              className={`pixel-btn bg-[#101016] px-3 py-2 text-[9px] ${
                crtEnabled ? 'text-[#00F0FF]' : 'text-slate-400'
              }`}
            >
              CRT: {crtEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => onToggleLowVfx(!lowVfx)}
              className={`pixel-btn bg-[#101016] px-3 py-2 text-[9px] ${
                lowVfx ? 'text-[#FF9900]' : 'text-[#39FF14]'
              }`}
            >
              VFX: {lowVfx ? 'LOW' : 'FULL'}
            </button>
            <button
              type="button"
              onClick={() => setPixelCursorEnabled(!pixelCursorEnabled)}
              className={`pixel-btn bg-[#101016] px-3 py-2 text-[9px] ${
                pixelCursorEnabled ? 'text-[#FFD700]' : 'text-slate-400'
              }`}
            >
              GLOVE: {pixelCursorEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Server URL Override */}
          <div className="border-t-2 border-[#232333] pt-3">
            <div className="font-retro text-lg text-slate-300">
              DEFAULT SERVER:{' '}
              <span className="text-[#39FF14]">{defaultUrl}</span>
            </div>

            <label className="mt-2 block">
              <span className="font-pixel text-[9px] text-slate-400">
                CUSTOM SERVER URL
              </span>
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://bomb-card-game.onrender.com"
                className="mt-1.5 w-full border-2 border-[#2B2B3D] bg-[#09090D] px-3 py-2 font-retro text-xl text-white outline-none focus:border-[#00F0FF]"
              />
            </label>

            {testStatus && (
              <div className="mt-2 font-pixel text-[9px] text-[#FF9900]">
                STATUS: {testStatus}
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleTest}
                className="pixel-btn bg-[#101016] px-3 py-2 text-[9px] text-[#FF9900]"
              >
                TEST HEALTH
              </button>
              <button
                type="button"
                onClick={() => {
                  onSave(urlInput.trim() || null);
                  onClose();
                }}
                className="pixel-btn bg-[#101016] px-3 py-2 text-[9px] text-[#39FF14]"
              >
                SAVE &amp; RECONNECT
              </button>
              <button
                type="button"
                onClick={() => {
                  onSave(null);
                  onClose();
                }}
                className="pixel-btn bg-[#101016] px-3 py-2 text-[9px] text-[#F8FAFC]"
              >
                RESET DEFAULT
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
