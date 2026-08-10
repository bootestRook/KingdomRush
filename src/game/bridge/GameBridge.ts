import type { BattleCommand } from '../simulation/commands/BattleCommand';
import type { BattleSummary } from '../simulation/state/BattleState';

type CommandSink = (command: BattleCommand) => void;
type SummaryListener = (summary: Readonly<BattleSummary>) => void;

export class GameBridge {
  private commandSink: CommandSink | null = null;
  private readonly summaryListeners = new Set<SummaryListener>();
  private latestSummary: Readonly<BattleSummary> | null = null;

  send(command: BattleCommand): void {
    this.commandSink?.(command);
  }

  bindCommandSink(sink: CommandSink): () => void {
    this.commandSink = sink;

    return () => {
      if (this.commandSink === sink) {
        this.commandSink = null;
      }
    };
  }

  publishSummary(summary: Readonly<BattleSummary>): void {
    this.latestSummary = summary;
    for (const listener of this.summaryListeners) {
      listener(summary);
    }
  }

  subscribeSummary(listener: SummaryListener): () => void {
    this.summaryListeners.add(listener);
    if (this.latestSummary) listener(this.latestSummary);
    return () => this.summaryListeners.delete(listener);
  }
}
