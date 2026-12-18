import { Controller, Post, Body, Get, Query, UseGuards, Request } from '@nestjs/common';
import { AiService } from './ai.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { AiChatDto, GenerateProposalDto } from './dto/ai.dto';

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private aiService: AiService) {}

  @Post('proposal')
  async generateProposal(@Body() dto: GenerateProposalDto, @Request() req: any) {
    return this.aiService.generateProposal(dto, req.user);
  }

  @Get('vendors')
  async recommendVendors(
    @Query('category') category: string,
    @Query('budget') budget: string,
    @Request() req: any,
  ) {
    return this.aiService.recommendVendors(category || 'all', Number(budget || 1000000), req.user);
  }

  @Post('chat')
  async chat(@Body() dto: AiChatDto, @Request() req: any) {
    return this.aiService.chat(dto.message, req.user);
  }
}
