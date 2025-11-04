import { Show } from "solid-js";

interface KeyboardShortcutsProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function KeyboardShortcuts(props: KeyboardShortcutsProps) {
  const shortcuts = [
    { keys: ["?"], description: "Show keyboard shortcuts" },
    { keys: ["t"], description: "Toggle theme (dark/light)" },
    { keys: ["p"], description: "Switch to Portfolio view" },
    { keys: ["n"], description: "Create new watchlist" },
    { keys: ["d"], description: "Delete current watchlist" },
    { keys: ["r"], description: "Refresh watchlist data" },
    { keys: ["1"], description: "Set timeframe to 1 Day" },
    { keys: ["2"], description: "Set timeframe to 1 Week" },
    { keys: ["3"], description: "Set timeframe to 1 Month" },
    { keys: ["4"], description: "Set timeframe to 3 Months" },
    { keys: ["5"], description: "Set timeframe to 6 Months" },
    { keys: ["6"], description: "Set timeframe to 1 Year" },
    { keys: ["Esc"], description: "Close modal/dialog" },
    { keys: ["↑", "↓"], description: "Navigate stocks in watchlist" },
    { keys: ["Enter"], description: "Open stock chart modal" },
  ];

  return (
    <Show when={props.isOpen}>
      <div class="shortcuts-overlay" onClick={props.onClose}>
        <div class="shortcuts-content" onClick={(e) => e.stopPropagation()}>
          <div class="shortcuts-header">
            <h2>Keyboard Shortcuts</h2>
            <button class="close-btn" onClick={props.onClose}>
              ✕
            </button>
          </div>

          <div class="shortcuts-grid">
            {shortcuts.map((shortcut) => (
              <div class="shortcut-item">
                <span class="shortcut-description">{shortcut.description}</span>
                <div class="shortcut-keys">
                  {shortcut.keys.map((key) => (
                    <kbd class="shortcut-key">{key}</kbd>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div class="shortcuts-footer">
            Press <kbd class="shortcut-key">?</kbd> anytime to show this dialog
          </div>
        </div>
      </div>
    </Show>
  );
}
