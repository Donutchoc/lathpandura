
import {
  Controller,
  Get,
  UseGuards,
} from '@nestjs/common';

import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/strategies/jwt-auth.guard';

@Controller('dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
  ) {}

  // Dashboard statistics
  @Get('statistics')
  async getStatistics() {
    return this.dashboardService.getStatistics();
  }

  // Recent system activities
  @Get('recent-activities')
  async getRecentActivities() {
    return this.dashboardService.getRecentActivities();
  }

  // Login history
  @Get('login-history')
  async getLoginHistory() {
    return this.dashboardService.getLoginHistory();
  }

  // Currently active sessions
  @Get('active-sessions')
  async getActiveSessions() {
    return this.dashboardService.getActiveSessions();
  }
}
