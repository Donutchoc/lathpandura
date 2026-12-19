import {
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createClient,
  SupabaseClient,
} from '@supabase/supabase-js';

@Injectable()
export class SupabaseService implements OnModuleInit {
  private supabase: SupabaseClient;
  private readonly logger = new Logger(SupabaseService.name);

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
    const supabaseKey = this.configService.get<string>('SUPABASE_SECRET_KEY');

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Supabase URL or Secret Key is missing.');
    }

    this.supabase = createClient(supabaseUrl, supabaseKey);
  }

  async onModuleInit() {
    const { error } = await this.supabase
      .from('app_role')
      .select('role_id')
      .limit(1);

    if (error) {
      this.logger.error(`Supabase connection failed: ${error.message}`);
      return;
    }

    this.logger.log('Supabase database connection successful!');
  }

  getClient(): SupabaseClient {
    return this.supabase;
  }
}