/**
 * Application-wide logger backed by winston.
 *
 * Log destinations:
 * - Console (always, with color in dev)
 * - File: <userData>/automation/logs/app-YYYY-MM-DD.log (rotated daily,
 *   max 30 days or 100MB total, per Req 18.3)
 * - File: <userData>/automation/logs/error-YYYY-MM-DD.log (errors only)
 *
 * Each log entry is a JSON object with: timestamp, level, message, ...meta.
 *
 * Usage:
 *   logger.info('event.name', { key: 'value' });
 *   logger.error('event.failed', { error: String(err) });
 */
import { app } from 'electron';
import { join } from 'node:path';
import winston from 'winston';
import 'winston-daily-rotate-file';

const isDev = !app.isPackaged;
const logsDir = join(app.getPath('userData'), 'automation', 'logs');

const baseFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
);

const consoleFormat = winston.format.combine(
  baseFormat,
  isDev
    ? winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          const metaStr = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
          return `${String(timestamp)} [${level}] ${String(message)}${metaStr}`;
        }),
      )
    : winston.format.json(),
);

const fileFormat = winston.format.combine(baseFormat, winston.format.json());

export const logger = winston.createLogger({
  level: isDev ? 'debug' : 'info',
  defaultMeta: {
    service: 'automation-main',
    pid: process.pid,
  },
  transports: [
    new winston.transports.Console({ format: consoleFormat }),
    new winston.transports.DailyRotateFile({
      filename: join(logsDir, 'app-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      zippedArchive: true,
      maxSize: '20m',
      maxFiles: '30d',
      format: fileFormat,
      level: 'info',
    }),
    new winston.transports.DailyRotateFile({
      filename: join(logsDir, 'error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      zippedArchive: true,
      maxSize: '20m',
      maxFiles: '30d',
      format: fileFormat,
      level: 'error',
    }),
  ],
});
