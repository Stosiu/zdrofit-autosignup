import chalk from 'chalk';

export const log = {
  timestamp: (text: string) => chalk.gray(text),
  success: (text: string) => chalk.green(text),
  error: (text: string) => chalk.red(text),
  className: (text: string) => chalk.bold(text),
  info: (text: string) => chalk.blue(text),
  warn: (text: string) => chalk.hex('#FF8C00')(text),
  header: (text: string) => chalk.bold(text),
  dim: (text: string) => chalk.gray(text),
  muted: (text: string) => chalk.gray(text),
  celebration: (text: string) => chalk.bold.green(text),
};
