import chalk from 'chalk';

export const log = {
  timestamp: (text: string) => chalk.dim(text),
  success: (text: string) => chalk.green(text),
  error: (text: string) => chalk.red(text),
  className: (text: string) => chalk.bold(text),
  info: (text: string) => chalk.cyan(text),
  warn: (text: string) => chalk.yellow(text),
  header: (text: string) => chalk.bold(text),
  dim: (text: string) => chalk.dim(text),
};
