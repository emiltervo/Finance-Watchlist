import { Show, createSignal, createEffect } from "solid-js";
import StockChart from "./StockChart";

interface Props {
  open: boolean;
  symbol: string | null;
  onClose: () => void;
  isDark: boolean;
}

export default function StockModal(props: Props) {
  const [days, setDays] = createSignal<number>(1);

  const options = [
    { d: 1, label: "1D" }, { d: 7, label: "1W" }, { d: 30, label: "1M" }, { d: 90, label: "3M" }, { d: 180, label: "6M" }, { d: 365, label: "1Y" }, { d: 1825, label: "5Y" }, { d: -1, label: "All" }
  ];

  return (
    <Show when={props.open}>
      <div class="modal-overlay" onClick={props.onClose} />
      <div class="modal">
        <div class="modal-header">
          <h3>{props.symbol}</h3>
          <div class="modal-actions">
            <select class="timeframe-select" value={days()} onChange={(e) => setDays(Number(e.currentTarget.value))}>
              {options.map((o) => (
                <option value={o.d}>{o.label}</option>
              ))}
            </select>
            <button class="btn" onClick={props.onClose}>Close</button>
          </div>
        </div>
        <div class="chart-wrapper">
          <StockChart symbol={props.symbol} days={days()} onChangeDays={setDays} isDark={props.isDark} />
        </div>
      </div>
    </Show>
  );
}


