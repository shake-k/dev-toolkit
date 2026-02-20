const COLORS = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  gray: "\x1b[90m",
};

export const logger = {
  info(message: string): void {
    console.log(`${COLORS.blue}ℹ${COLORS.reset} ${message}`);
  },

  success(message: string): void {
    console.log(`${COLORS.green}✓${COLORS.reset} ${message}`);
  },

  warn(message: string): void {
    console.log(`${COLORS.yellow}⚠${COLORS.reset} ${message}`);
  },

  error(message: string): void {
    console.error(`${COLORS.red}✖${COLORS.reset} ${message}`);
  },

  dim(message: string): void {
    console.log(`${COLORS.gray}${message}${COLORS.reset}`);
  },

  table(data: Record<string, unknown>[]): void {
    console.table(data);
  },
};

export class Spinner {
  private frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  private frameIndex = 0;
  private interval: ReturnType<typeof setInterval> | null = null;
  private message: string;
  private isRunning = false;

  constructor(message: string) {
    this.message = message;
  }

  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    process.stdout.write(`${this.frames[0]} ${this.message}`);
    this.interval = setInterval(() => {
      this.frameIndex = (this.frameIndex + 1) % this.frames.length;
      process.stdout.write(
        `\r${COLORS.blue}${this.frames[this.frameIndex]}${COLORS.reset} ${this.message}`
      );
    }, 80);
  }

  stop(finalMessage?: string): void {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    process.stdout.write("\r\x1b[K");
    if (finalMessage) {
      logger.success(finalMessage);
    }
  }

  fail(errorMessage: string): void {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    process.stdout.write("\r\x1b[K");
    logger.error(errorMessage);
  }
}
