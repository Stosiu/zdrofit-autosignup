import { describe, it, expect, beforeAll } from 'vitest';
import { config } from 'dotenv';
import { ZdrofitApiClient } from './api-client.js';
import { loadConfig } from './config.js';
import type { ClassItem } from './types.js';

config();

describe('Zdrofit E2E Tests', () => {
  let client: ZdrofitApiClient;
  let appConfig: ReturnType<typeof loadConfig>;

  beforeAll(async () => {
    appConfig = loadConfig();
    client = new ZdrofitApiClient(appConfig.baseUrl);
    await client.authenticate(appConfig.auth);
  });

  describe('Authentication', () => {
    it('should be authenticated', () => {
      expect(client.isAuthenticated()).toBe(true);
    });
  });

  describe('Clubs', () => {
    it('should fetch available clubs', async () => {
      const clubs = await client.getAvailableClubs();

      expect(clubs).toBeInstanceOf(Array);
      expect(clubs.length).toBeGreaterThan(0);

      const club = clubs.find((c) => c.Id === appConfig.classSearch.clubId);
      expect(club).toBeDefined();

      console.log(`Found ${clubs.length} clubs. Selected club: ${club?.FullName}`);
    });
  });

  describe('Classes', () => {
    it('should fetch weekly classes', async () => {
      const weeklyClasses = await client.getWeeklyClasses(appConfig.classSearch.clubId, 6);

      expect(weeklyClasses.CalendarData).toBeInstanceOf(Array);
      expect(weeklyClasses.CalendarData.length).toBeGreaterThan(0);

      const totalClasses = weeklyClasses.CalendarData.reduce((acc, zone) => {
        return (
          acc +
          zone.ClassesPerHour.reduce((hourAcc, hour) => {
            return hourAcc + hour.ClassesPerDay.flat().length;
          }, 0)
        );
      }, 0);

      console.log(`Found ${totalClasses} classes across ${weeklyClasses.CalendarData.length} zones`);
    });

    it('should find matching classes based on config', async () => {
      const weeklyClasses = await client.getWeeklyClasses(appConfig.classSearch.clubId, 6);
      const matchingClasses = client.findMatchingClasses(weeklyClasses, appConfig.classSearch);

      console.log(
        `\nMatching classes for "${appConfig.classSearch.nameContains}" ` +
          `(${appConfig.classSearch.minHour}:00 - ${appConfig.classSearch.maxHour}:00) ` +
          `with statuses [${appConfig.classSearch.allowedStatuses.join(', ')}]:`
      );

      matchingClasses.forEach((c: ClassItem) => {
        const date = new Date(c.StartTime);
        console.log(
          `  - ${c.Name} | ${date.toLocaleDateString()} ${date.toLocaleTimeString()} | ` +
            `${c.Status} | ${c.BookingIndicator.Available}/${c.BookingIndicator.Limit} spots | ${c.Trainer}`
        );
      });

      expect(matchingClasses).toBeInstanceOf(Array);
    });
  });

  describe('Booking', () => {
    it('should book a class (or dry run)', async () => {
      const weeklyClasses = await client.getWeeklyClasses(appConfig.classSearch.clubId, 6);
      const matchingClasses = client.findMatchingClasses(weeklyClasses, appConfig.classSearch);

      const classToBook = matchingClasses[0];

      if (!classToBook) {
        console.log('No classes found matching criteria - skipping booking test');
        return;
      }

      const date = new Date(classToBook.StartTime);
      console.log(
        `\nSelected class: ${classToBook.Name} | ${date.toLocaleDateString()} ${date.toLocaleTimeString()} | ${classToBook.Trainer}`
      );

      if (appConfig.dryRun) {
        console.log('DRY RUN: Would book class ID:', classToBook.Id);
        return;
      }

      const result = await client.bookClass(classToBook.Id, appConfig.classSearch.clubId);
      console.log('Booking result:', result);
      expect(result).toBeDefined();
    });
  });
});
