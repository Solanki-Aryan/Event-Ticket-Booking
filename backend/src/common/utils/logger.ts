export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';
type Meta = Record<string, unknown>;

const order: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };

/** Minimal structured JSON logger (one line per event) – no external dependency. */
export class Logger {
  constructor(private readonly level: LogLevel = 'info') {}

  debug(message: string, meta?: Meta): void {
    this.write('debug', message, meta);
  }
  info(message: string, meta?: Meta): void {
    this.write('info', message, meta);
  }
  warn(message: string, meta?: Meta): void {
    this.write('warn', message, meta);
  }
  error(message: string, meta?: Meta): void {
    this.write('error', message, meta);
  }

  private write(level: Exclude<LogLevel, 'silent'>, message: string, meta?: Meta): void {
    if (order[level] < order[this.level]) return;
    const line = JSON.stringify({ time: new Date().toISOString(), level, message, ...meta });
    (level === 'error' || level === 'warn' ? console.error : console.log)(line);
  }
}
