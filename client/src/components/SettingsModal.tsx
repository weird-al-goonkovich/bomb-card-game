import React, { useState } from 'react';
import { getDefaultServerUrl } from '../socket';
import { sfx } from '../sfx';

interface SettingsModalProps {
  currentUrl: string;
  crtEnabled: boolean;
  onToggleCrt: (enabled: boolean) => void;
  onSave: (nextUrl: string | null) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  currentUrl,
  crtEnabled,
  onToggleCrt,
  onSave,
  onClose,
}) => {
  const [urlInput, setUrlInput] = useState(currentUrl);
  const [testStatus, setTestStatus] = useState<string | null>(null);
  const [sfxMuted, setSfxMuted] = useState<boolean>(sfx.isMuted());
  const defaultUrl = getDefaultServerUrl();

  const handleTest = async () => {
    const target = urlInput.trim().replace(/\/+$/, '');
    if (!target) return;
    setTestStatus('TESTING...');
    try {
      const res = await fetch(`${target}/health`);
      if (res.ok) {
        setTestStatus('ONLINE (200 OK)');
      } else {
        setTestStatus(`HTTP ${res.status}`);
      }
    } catch {
      setTestStatus('UNREACHABLE');
    }
  };

  const toggleMute = () => {
    const next = !sfxMuted;
    sfx.setMuted(next);
    setSfxMuted(next);
    if (!next) sfx.powerUpPop();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="pixel-panel w-full max-w-lg p-5">
        <div className="flex items-center justify-between border-b-2 border-[#2B2B3D] pb-3">
          <h2 className="font-pixel text-xs text-[#00F0FF]">
            SYSTEM &amp; AUDIO SETTINGS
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
          {/* Audio + CRT Visual Toggles */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={toggleMute}
              className={`pixel-btn bg-[#101016] px-3 py-2.5 text-[9px] ${
                sfxMuted ? 'text-[#FF2A55]' : 'text-[#39FF14]'
              }`}
            >
              8-BIT SFX: {sfxMuted ? 'MUTED' : 'ON'}
            </button>
            <button
              type="button"
              onClick={() => onToggleCrt(!crtEnabled)}
              className={`pixel-btn bg-[#101016] px-3 py-2.5 text-[9px] ${
                crtEnabled ? 'text-[#00F0FF]' : 'text-slate-400'
              }`}
            >
              CRT SCANLINES: {crtEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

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
                placeholder="https://your-server.onrender.com"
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
