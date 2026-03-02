import chalk from 'chalk';

export const log = {
  timestamp: (text: string) => chalk.gray(text),
  success: (text: string) => chalk.green(text),
  error: (text: string) => chalk.red(text),
  className: (text: string) => chalk.bold(text),
  info: (text: string) => chalk.cyan(text),
  warn: (text: string) => chalk.yellow(text),
  header: (text: string) => chalk.bold(text),
  dim: (text: string) => chalk.gray(text),
  muted: (text: string) => chalk.hex('#888')(text),
  celebration: (text: string) => chalk.bold.magenta(text),
};
