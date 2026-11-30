import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

export const typeOrmConfig = TypeOrmModule.forRootAsync({
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: (configService: ConfigService) => {
    const includableOptions = configService.getOrThrow('NODE_ENV')?.includes('dev') 
    ? {}
    : { ssl: { rejectUnauthorized: false } }
    return {
      type: 'postgres',
      host: configService.getOrThrow<string>('DB_HOST'),
      port: configService.getOrThrow<number>('DB_PORT'),
      username: configService.getOrThrow<string>('DB_USER'),
      password: configService.getOrThrow<string>('DB_PASSWORD'),
      database: configService.getOrThrow<string>('DB_NAME'),
      autoLoadEntities: true,
      synchronize: false,
      logging: ['query'],
      ...includableOptions,
    };
  },
});

