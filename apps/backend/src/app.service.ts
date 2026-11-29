import { Injectable } from '@nestjs/common';

export interface AppInfo {
  name: string;
  version: string;
}

@Injectable()
export class AppService {
  getInfo(): AppInfo {
    return {
      name: 'Sistema de Gestión de Pasantías',
      version: '0.1.0',
    };
  }
}
