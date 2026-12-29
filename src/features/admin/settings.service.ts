import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ClassConstructor, plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Role } from '../auth/entities/role.entity';
import { SystemSetting } from './entities/system-setting.entity';
import {
  DEFAULT_SETTINGS,
  SETTINGS_DTOS,
  SETTINGS_SECTIONS,
  SettingsSection,
  SystemSettings,
} from './dtos/settings.dto';
import { isAdministratorRoleTitle } from './admin-roles';

export interface SettingsMeta {
  updatedAt: Date | null;
  updatedBy: number | null;
}

/** Persists platform settings in `system_settings`, one row per section. */
@Injectable()
export class SettingsService {
  private cached: SystemSettings | null = null;
  private meta: Record<SettingsSection, SettingsMeta> | null = null;

  static isSection(value: string): value is SettingsSection {
    return (SETTINGS_SECTIONS as readonly string[]).includes(value);
  }

  async getAll(): Promise<SystemSettings> {
    if (this.cached) return this.cached;
    const rows = await SystemSetting.find();
    const settings = structuredClone(DEFAULT_SETTINGS);
    const meta = Object.fromEntries(
      SETTINGS_SECTIONS.map((s) => [s, { updatedAt: null, updatedBy: null }]),
    ) as Record<SettingsSection, SettingsMeta>;
    for (const row of rows) {
      if (!SettingsService.isSection(row.key)) continue;
      // Merge over defaults so new fields added later get sensible values.
      Object.assign(settings[row.key], row.value);
      meta[row.key] = { updatedAt: row.updatedAt, updatedBy: row.updatedBy };
    }
    this.cached = settings;
    this.meta = meta;
    return settings;
  }

  async getMeta(): Promise<Record<SettingsSection, SettingsMeta>> {
    await this.getAll();
    return this.meta!;
  }

  async get<K extends SettingsSection>(section: K): Promise<SystemSettings[K]> {
    return (await this.getAll())[section];
  }

  /**
   * Validates and saves a partial update for one section.
   * Returns the previous and next values so callers can audit the change.
   */
  async update(section: string, patch: unknown, actorId: number) {
    if (!SettingsService.isSection(section)) {
      throw new NotFoundException('Unknown settings section.');
    }
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new BadRequestException('Settings must be an object.');
    }

    const current = await this.get(section);
    const allowed = Object.keys(DEFAULT_SETTINGS[section]);
    const unknown = Object.keys(patch).filter((key) => !allowed.includes(key));
    if (unknown.length > 0) {
      throw new BadRequestException(`Unknown setting(s): ${unknown.join(', ')}.`);
    }

    const next = { ...current, ...(patch as Record<string, unknown>) };
    const instance = plainToInstance(
      SETTINGS_DTOS[section] as ClassConstructor<object>,
      next,
    );
    const errors = await validate(instance as object, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    if (errors.length > 0) {
      throw new BadRequestException(
        errors.flatMap((error) => Object.values(error.constraints ?? {})),
      );
    }
    if (section === 'registration') {
      await this.assertDefaultRole((next as SystemSettings['registration']).defaultRoleId);
    }

    await SystemSetting.save(
      SystemSetting.create({ key: section, value: next, updatedBy: actorId }),
    );
    this.cached = null;
    this.meta = null;
    return { previous: current, next: next as SystemSettings[typeof section] };
  }

  /** Settings safe to show before sign-in. */
  async getPublic() {
    const { announcement, general, platform, registration } = await this.getAll();
    return {
      appName: general.appName,
      supportEmail: general.supportEmail,
      defaultLocale: general.defaultLocale,
      maintenanceMode: platform.maintenanceMode,
      maintenanceMessage: platform.maintenanceMessage,
      registrationEnabled: registration.enabled,
      requireApproval: registration.requireApproval,
      announcement: announcement.enabled ? announcement.message.trim() : '',
    };
  }

  clearCache() {
    this.cached = null;
    this.meta = null;
  }

  private async assertDefaultRole(roleId: number | null) {
    if (roleId === null || roleId === undefined) return;
    const role = await Role.findOneBy({ id: roleId });
    if (!role) {
      throw new BadRequestException('Default role does not exist.');
    }
    if (isAdministratorRoleTitle(role.title)) {
      throw new BadRequestException(
        'An administrator role cannot be the default role for new accounts.',
      );
    }
  }
}
