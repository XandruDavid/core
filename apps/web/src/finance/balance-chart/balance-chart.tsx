import { useState } from "react";
import { type BalanceHistory, useBalanceHistory } from "./balance-history.ts";
import { BalancePlot } from "./balance-plot.tsx";
import { useChartView } from "./chart-view.ts";
import { WindowControls } from "./window-controls.tsx";

// Balances over time: one line per account plus net worth, with range buttons, from/to dates,
// drag and wheel zoom, and toggles. This component is all the rest of the app uses of this folder;
// it reads the accounts, transactions and categories collections itself.
export function BalanceChart() {
  const history = useBalanceHistory();
  const { from, to } = history.extent;
  // Starts over when the history's span changes, such as after importing older transactions:
  // the window was picked within the old span.
  return <HistoryChart key={`${from}-${to}`} history={history} />;
}

function HistoryChart({ history }: { history: BalanceHistory }) {
  const { ledgers, extent } = history;
  const { view, moveTo, zoom } = useChartView(extent);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());

  const toggle = (id: string) =>
    setHidden((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <section>
      <WindowControls window={view.target} extent={extent} onChange={moveTo} />
      <div>
        {ledgers.map(({ series: { id, name, color } }) => (
          <label key={id} style={{ marginRight: "1rem" }}>
            <input
              type="checkbox"
              checked={!hidden.has(id)}
              onChange={() => toggle(id)}
              style={{ accentColor: color }}
            />
            {name}
          </label>
        ))}
      </div>
      <BalancePlot
        history={history}
        view={view}
        hidden={hidden}
        onZoom={zoom}
      />
    </section>
  );
}
