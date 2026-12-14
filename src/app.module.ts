import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './users/users.module'; 
import { PrismaModule } from './prisma/prisma.module'; 
import { TerminalModule } from './terminals/terminal.module';
import { VehiclesModule } from './vehicles/vehicles.module';
import { RoutesModule } from './routes/routes.module';
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }), 
    PrismaModule,                            
    UsersModule,
    TerminalModule,
    VehiclesModule,
     RoutesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})  
export class AppModule {}
