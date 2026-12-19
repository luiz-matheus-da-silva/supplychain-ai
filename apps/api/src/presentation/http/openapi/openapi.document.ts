import { z, type ZodType } from 'zod';

import { analysesQuerySchema } from '../schemas/analyses-query.schema.js';
import { analyticsQuerySchema } from '../schemas/analytics-query.schema.js';
import { demandAnalysisBodySchema } from '../schemas/demand-analysis-body.schema.js';
import { deliveryAnalysisBodySchema } from '../schemas/delivery-analysis-body.schema.js';
import { orderParamsSchema, ordersQuerySchema } from '../schemas/orders-query.schema.js';
import { categoriesQuerySchema } from '../schemas/categories-query.schema.js';
import { productsQuerySchema } from '../schemas/products-query.schema.js';
import { sellerAnalysisBodySchema } from '../schemas/seller-analysis-body.schema.js';
import { sellersQuerySchema } from '../schemas/sellers-query.schema.js';

/**
 * Documento OpenAPI 3.0 da API.
 *
 * Os PARÂMETROS e o CORPO são gerados a partir dos mesmos schemas Zod que validam as
 * requisições, então documentação e validação não podem divergir. Só as RESPOSTAS são
 * descritas à mão, em `components.schemas` abaixo.
 *
 * Um teste (openapi.test.ts) garante que toda rota registrada na API aparece aqui.
 */

type JsonSchema = Record<string, unknown>;

/** Converte um schema Zod em JSON Schema, removendo ruído que o Swagger UI não precisa. */
function toJsonSchema(schema: ZodType): JsonSchema {
  const { $schema: _ignored, ...jsonSchema } = z.toJSONSchema(schema, {
    io: 'input',
    unrepresentable: 'any',
  }) as JsonSchema;

  return jsonSchema;
}

/** Transforma as propriedades de um schema de query em `parameters` do OpenAPI. */
function queryParameters(schema: ZodType) {
  const jsonSchema = toJsonSchema(schema);
  const properties = (jsonSchema.properties ?? {}) as Record<string, JsonSchema>;
  const required = new Set((jsonSchema.required ?? []) as string[]);

  return Object.entries(properties).map(([name, propertySchema]) => {
    // Zod usa o maior inteiro seguro como "sem limite"; isso só atrapalha a leitura.
    const { maximum, ...rest } = propertySchema;
    const cleaned = typeof maximum === 'number' && maximum > 1_000_000_000 ? rest : propertySchema;

    return { name, in: 'query', required: required.has(name), schema: cleaned };
  });
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

const jsonResponse = (description: string, schema: JsonSchema) => ({
  description,
  content: { 'application/json': { schema } },
});

const errorResponse = (description: string) => jsonResponse(description, ref('ApiError'));

const number = { type: 'number' };
const nullableNumber = { type: 'number', nullable: true };
const nullableString = { type: 'string', nullable: true };
const nullableDate = { type: 'string', format: 'date-time', nullable: true };

/** Monta um schema de objeto onde todas as propriedades listadas são obrigatórias. */
const object = (properties: Record<string, JsonSchema>): JsonSchema => ({
  type: 'object',
  required: Object.keys(properties),
  properties,
});

const paginated = (itemSchema: string): JsonSchema =>
  object({
    data: { type: 'array', items: ref(itemSchema) },
    pagination: ref('Pagination'),
  });

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'SupplyChain AI API',
    version: '1.0.0',
    description:
      'Consulta de dados históricos do dataset Olist, métricas determinísticas de entrega e ' +
      'análises assistidas por IA. Todos os dados são históricos (2016-2018).',
  },
  tags: [
    {
      name: 'Analytics',
      description: 'Indicadores calculados no banco (fonte oficial dos números).',
    },
    { name: 'Orders', description: 'Pedidos.' },
    { name: 'Products', description: 'Produtos e categorias.' },
    { name: 'Sellers', description: 'Vendedores e seus indicadores.' },
    { name: 'AI', description: 'Análises interpretadas por IA a partir das métricas oficiais.' },
    { name: 'System', description: 'Infraestrutura.' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Verifica se a API está de pé',
        responses: {
          200: jsonResponse(
            'API saudável.',
            object({ status: { type: 'string' }, service: { type: 'string' } }),
          ),
        },
      },
    },
    '/api/dashboard/summary': {
      get: {
        tags: ['Analytics'],
        summary: 'Resumo do dashboard no período',
        description:
          'Pedidos, receita de itens, frete, atrasos e nota média. Período por data de compra.',
        parameters: queryParameters(analyticsQuerySchema),
        responses: {
          200: jsonResponse('Resumo do período.', ref('DashboardSummary')),
          400: errorResponse('Parâmetros inválidos.'),
        },
      },
    },
    '/api/deliveries/metrics': {
      get: {
        tags: ['Analytics'],
        summary: 'Métricas de entrega no período',
        description:
          'Considera só pedidos entregues com data real e estimada. `averageDeliveryDays` é null ' +
          'quando não há dados (e não zero).',
        parameters: queryParameters(analyticsQuerySchema),
        responses: {
          200: jsonResponse('Métricas de entrega.', ref('DeliveryMetrics')),
          400: errorResponse('Parâmetros inválidos.'),
        },
      },
    },
    '/api/orders': {
      get: {
        tags: ['Orders'],
        summary: 'Lista pedidos (paginada)',
        parameters: queryParameters(ordersQuerySchema),
        responses: {
          200: jsonResponse('Página de pedidos.', paginated('OrderListItem')),
          400: errorResponse('Parâmetros inválidos.'),
        },
      },
    },
    '/api/orders/{id}': {
      get: {
        tags: ['Orders'],
        summary: 'Detalha um pedido',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: toJsonSchema(orderParamsSchema.shape.id),
          },
        ],
        responses: {
          200: jsonResponse(
            'Pedido com itens, pagamentos e avaliações.',
            object({ data: ref('OrderDetail') }),
          ),
          400: errorResponse('Identificador inválido.'),
          404: errorResponse('Pedido não encontrado.'),
        },
      },
    },
    '/api/products': {
      get: {
        tags: ['Products'],
        summary: 'Lista produtos (paginada)',
        parameters: queryParameters(productsQuerySchema),
        responses: {
          200: jsonResponse('Página de produtos.', paginated('ProductListItem')),
          400: errorResponse('Parâmetros inválidos.'),
        },
      },
    },
    '/api/categories': {
      get: {
        tags: ['Products'],
        summary: 'Lista categorias com indicadores (paginada)',
        description:
          'Indicadores por categoria no período, com `metadata` de definições e limitações ' +
          '(um pedido com itens de várias categorias conta em cada uma).',
        parameters: queryParameters(categoriesQuerySchema),
        responses: {
          200: jsonResponse('Página de categorias.', {
            ...paginated('CategoryListItem'),
            properties: {
              ...(paginated('CategoryListItem').properties as Record<string, JsonSchema>),
              metadata: { type: 'object', additionalProperties: true },
            },
          }),
          400: errorResponse('Parâmetros inválidos.'),
        },
      },
    },
    '/api/sellers': {
      get: {
        tags: ['Sellers'],
        summary: 'Lista vendedores com indicadores (paginada)',
        description:
          'A resposta traz `metadata` com a definição de cada métrica e as limitações de ' +
          'interpretação (ex.: avaliações pertencem ao pedido, não ao vendedor).',
        parameters: queryParameters(sellersQuerySchema),
        responses: {
          200: jsonResponse('Página de vendedores.', {
            ...paginated('SellerListItem'),
            properties: {
              ...(paginated('SellerListItem').properties as Record<string, JsonSchema>),
              metadata: { type: 'object', additionalProperties: true },
            },
          }),
          400: errorResponse('Parâmetros inválidos.'),
        },
      },
    },
    '/api/ai/analyses': {
      get: {
        tags: ['AI'],
        summary: 'Lista as análises de IA já executadas',
        description:
          'Histórico das execuções dos três workflows, da mais recente para a mais antiga. Traz ' +
          'status, duração, modelo, o resumo do modelo (quando houve) e uma mensagem de erro ' +
          'controlada. O relatório completo está em `/api/ai/analyses/{id}`.',
        parameters: queryParameters(analysesQuerySchema),
        responses: {
          200: jsonResponse('Execuções paginadas.', paginated('AnalysisSummary')),
          400: errorResponse('Parâmetros inválidos.'),
        },
      },
    },
    '/api/ai/analyses/{id}': {
      get: {
        tags: ['AI'],
        summary: 'Abre uma análise anterior',
        description:
          'Devolve o pedido e o relatório completo exatamente como a execução o devolveu na ' +
          'época (métricas, evidências e interpretação).',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        responses: {
          200: jsonResponse('A execução e o seu relatório.', ref('AnalysisDetail')),
          400: errorResponse('Identificador inválido.'),
          404: errorResponse('Análise não encontrada.'),
        },
      },
    },
    '/api/ai/delivery-analysis': {
      post: {
        tags: ['AI'],
        summary: 'Executa a análise de entregas com IA',
        description:
          'Consulta as métricas oficiais, calcula percentuais em código e pede ao modelo uma ' +
          'interpretação estruturada. Pode levar dezenas de segundos.',
        requestBody: {
          required: false,
          content: { 'application/json': { schema: toJsonSchema(deliveryAnalysisBodySchema) } },
        },
        responses: {
          200: jsonResponse(
            'Métricas, suficiência da amostra e análise (nula se a amostra for insuficiente).',
            ref('DeliveryAnalysisReport'),
          ),
          400: errorResponse('Corpo inválido.'),
          503: errorResponse('Modelo de IA não configurado.'),
        },
      },
    },
    '/api/ai/seller-analysis': {
      post: {
        tags: ['AI'],
        summary: 'Executa a análise de um vendedor com IA',
        description:
          'Consulta os indicadores oficiais do vendedor, verifica o tamanho da amostra em código ' +
          'e pede ao modelo uma interpretação estruturada com ressalvas. Pode levar dezenas de segundos.',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: toJsonSchema(sellerAnalysisBodySchema) } },
        },
        responses: {
          200: jsonResponse(
            'Indicadores, suficiência da amostra e análise (nula se o volume for insuficiente).',
            ref('SellerAnalysisReport'),
          ),
          400: errorResponse('Corpo inválido.'),
          404: errorResponse('Vendedor não encontrado.'),
          503: errorResponse('Modelo de IA não configurado.'),
        },
      },
    },
    '/api/ai/demand-analysis': {
      post: {
        tags: ['AI'],
        summary: 'Compara a demanda de dois períodos com IA',
        description:
          'Os dois períodos são obrigatórios e explícitos (dias inclusivos, UTC). Totais, variações, ' +
          'ranking de categorias e contexto são calculados em código; o modelo só interpreta o que ' +
          'já foi calculado, sem prever o futuro. Pode levar dezenas de segundos.',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: toJsonSchema(demandAnalysisBodySchema) } },
        },
        responses: {
          200: jsonResponse(
            'Totais, variações, suficiência da amostra e análise (nula se o volume for insuficiente).',
            ref('DemandAnalysisReport'),
          ),
          400: errorResponse('Corpo inválido (períodos sobrepostos, curtos ou longos demais).'),
          404: errorResponse('Categoria não encontrada.'),
          503: errorResponse('Modelo de IA não configurado.'),
        },
      },
    },
  },
  components: {
    schemas: {
      ApiError: object({
        error: {
          type: 'object',
          required: ['code', 'message', 'requestId'],
          properties: {
            code: { type: 'string', example: 'INVALID_QUERY' },
            message: { type: 'string' },
            details: { description: 'Campos inválidos, quando aplicável.' },
            requestId: { type: 'string', description: 'Mesmo valor do cabeçalho x-request-id.' },
          },
        },
      }),
      Pagination: object({
        page: { type: 'integer' },
        limit: { type: 'integer' },
        totalItems: { type: 'integer' },
        totalPages: { type: 'integer' },
      }),
      DashboardSummary: object({
        totalOrders: number,
        totalItemRevenue: number,
        totalFreight: number,
        averageOrderValue: number,
        lateDeliveredOrders: number,
        lateDeliveryRate: number,
        averageReviewScore: nullableNumber,
      }),
      DeliveryMetrics: object({
        totalDeliveredOrders: number,
        onTimeDeliveredOrders: number,
        lateDeliveredOrders: number,
        lateDeliveryRate: number,
        averageDeliveryDays: nullableNumber,
      }),
      OrderListItem: object({
        orderId: { type: 'string' },
        customerId: { type: 'string' },
        status: { type: 'string' },
        purchaseTimestamp: nullableDate,
        deliveredCustomerAt: nullableDate,
        estimatedDeliveryAt: nullableDate,
        itemCount: number,
        totalItemValue: number,
        totalFreight: number,
      }),
      OrderDetail: {
        type: 'object',
        additionalProperties: true,
        description: 'Cabeçalho do pedido mais `items`, `payments` e `reviews`.',
      },
      ProductListItem: object({
        productId: { type: 'string' },
        categoryName: nullableString,
        categoryNameEnglish: nullableString,
        nameLength: nullableNumber,
        descriptionLength: nullableNumber,
        photosQuantity: nullableNumber,
        weightG: nullableNumber,
        lengthCm: nullableNumber,
        heightCm: nullableNumber,
        widthCm: nullableNumber,
      }),
      CategoryListItem: object({
        categoryName: { type: 'string' },
        categoryNameEnglish: nullableString,
        productCount: number,
        totalOrders: number,
        totalItems: number,
        totalItemRevenue: number,
        eligibleDeliveredOrders: number,
        lateDeliveredOrders: number,
        lateDeliveryRate: nullableNumber,
      }),
      SellerListItem: object({
        sellerId: { type: 'string' },
        zipCodePrefix: nullableString,
        city: nullableString,
        state: nullableString,
        totalOrders: number,
        totalItems: number,
        totalItemRevenue: number,
        totalFreight: number,
        eligibleDeliveredOrders: number,
        lateDeliveredOrders: number,
        lateDeliveryRate: nullableNumber,
        averageReviewScore: nullableNumber,
        reviewCount: number,
      }),
      DeliveryGroup: object({
        key: {
          type: 'string',
          description: '"AL" (UF do cliente) ou "SP→AL" (vendedor → cliente).',
        },
        totalDeliveredOrders: number,
        lateDeliveredOrders: number,
        lateDeliveryRate: number,
        differenceVsNationalPp: {
          type: 'number',
          description: 'Taxa do grupo menos a nacional, em pontos percentuais.',
        },
        shareOfLateOrders: {
          ...nullableNumber,
          description: 'Percentual dos atrasos nacionais neste grupo; null se não houve atraso.',
        },
      }),
      DeliveryBreakdown: object({
        groups: { type: 'array', items: ref('DeliveryGroup') },
        eligibleGroups: number,
        omittedGroups: number,
      }),
      DeliveryBreakdowns: object({
        customerState: ref('DeliveryBreakdown'),
        route: ref('DeliveryBreakdown'),
        limitations: { type: 'array', items: { type: 'string' } },
      }),
      DeliveryAnalysisReport: object({
        metrics: object({
          totalDeliveredOrders: number,
          onTimeDeliveredOrders: number,
          lateDeliveredOrders: number,
          lateDeliveryRate: number,
          averageDeliveryDays: nullableNumber,
          onTimeDeliveryRate: nullableNumber,
        }),
        breakdowns: {
          ...ref('DeliveryBreakdowns'),
          nullable: true,
          description:
            'Onde os atrasos se concentram, calculado em código (UF do cliente e rota UF do vendedor → ' +
            'UF do cliente). É null só quando a amostra é insuficiente. Continua preenchido quando ' +
            'degraded está preenchido. Mostra concentração, não causa.',
        },
        sufficiency: object({
          status: { type: 'string', enum: ['sufficient', 'limited', 'insufficient'] },
          isSufficient: { type: 'boolean' },
          reasons: { type: 'array', items: { type: 'string' } },
        }),
        analysis: {
          type: 'object',
          nullable: true,
          additionalProperties: true,
          description:
            'summary, riskLevel (low|moderate|high), findings[], recommendations[] e limitations[]. ' +
            'É null quando sufficiency.status é insufficient (a IA não é chamada) ou quando degraded está preenchido.',
        },
        degraded: {
          type: 'object',
          nullable: true,
          properties: { reason: { type: 'string' } },
          description:
            'Preenchido quando o modelo falhou (indisponível ou saída inválida): analysis é null, ' +
            'mas metrics e sufficiency continuam válidas.',
        },
      }),
      PeerComparison: object({
        peerCount: {
          ...number,
          description: 'Outros vendedores com amostra suficiente no período (o próprio não entra).',
        },
        peerMedian: number,
        peerP25: number,
        peerP75: number,
        differenceVsMedian: {
          type: 'number',
          description: 'Valor do vendedor menos a mediana (p.p. para atraso, pontos para nota).',
        },
        betterThanPeersPercent: {
          type: 'number',
          description:
            'Percentual dos outros vendedores com resultado estritamente pior. Empate não conta.',
        },
      }),
      ScoreDistribution: object({
        totalReviews: number,
        counts: object({ '1': number, '2': number, '3': number, '4': number, '5': number }),
        negativeShare: {
          ...nullableNumber,
          description: 'Notas 1 e 2, em %. Null sem avaliações.',
        },
        neutralShare: { ...nullableNumber, description: 'Nota 3, em %.' },
        positiveShare: { ...nullableNumber, description: 'Notas 4 e 5, em %.' },
      }),
      ScoreByPunctuality: object({
        onTime: object({ reviewCount: number, averageScore: nullableNumber }),
        late: object({ reviewCount: number, averageScore: nullableNumber }),
        gap: {
          ...nullableNumber,
          description: 'Média no prazo menos média com atraso, em pontos de nota.',
        },
      }),
      QuarterPoint: object({
        quarter: { type: 'string', description: 'Ex.: "2018-T1" (data de compra, UTC).' },
        eligibleDeliveredOrders: number,
        lateDeliveredOrders: number,
        lateDeliveryRate: {
          ...nullableNumber,
          description: 'Null com menos de 10 pedidos elegíveis no trimestre.',
        },
        reviewCount: number,
        averageReviewScore: {
          ...nullableNumber,
          description: 'Null com menos de 5 avaliações no trimestre.',
        },
      }),
      SellerInsights: object({
        benchmark: object({
          lateDeliveryRate: { ...ref('PeerComparison'), nullable: true },
          averageReviewScore: { ...ref('PeerComparison'), nullable: true },
        }),
        scoreDistribution: ref('ScoreDistribution'),
        scoreByPunctuality: ref('ScoreByPunctuality'),
        trend: object({
          quarters: { type: 'array', items: ref('QuarterPoint') },
          lateDeliveryRate: object({
            direction: {
              type: 'string',
              enum: ['improving', 'worsening', 'stable', 'insufficient'],
            },
            changePp: nullableNumber,
          }),
          averageReviewScore: object({
            direction: {
              type: 'string',
              enum: ['improving', 'worsening', 'stable', 'insufficient'],
            },
            change: nullableNumber,
          }),
        }),
        limitations: { type: 'array', items: { type: 'string' } },
      }),
      SellerAnalysisReport: object({
        metrics: ref('SellerListItem'),
        insights: {
          ...ref('SellerInsights'),
          nullable: true,
          description:
            'Comparação com os outros vendedores, distribuição das notas, nota por prazo e tendência por ' +
            'trimestre, calculadas em código. É null só quando a amostra é insuficiente. Continua ' +
            'preenchido quando degraded está preenchido. Mostra associação, não causa.',
        },
        sufficiency: object({
          status: { type: 'string', enum: ['sufficient', 'limited', 'insufficient'] },
          isSufficient: { type: 'boolean' },
          reasons: { type: 'array', items: { type: 'string' } },
        }),
        analysis: {
          type: 'object',
          nullable: true,
          additionalProperties: true,
          description:
            'summary, performanceLevel (low|moderate|high|undetermined), findings[], ' +
            'recommendations[] e limitations[]. É null quando sufficiency.status é insufficient ' +
            '(a IA não é chamada) ou quando degraded está preenchido.',
        },
        degraded: {
          type: 'object',
          nullable: true,
          properties: { reason: { type: 'string' } },
          description:
            'Preenchido quando o modelo falhou (indisponível ou saída inválida): analysis é null, ' +
            'mas metrics e sufficiency continuam válidas.',
        },
      }),
      AnalysisSummary: object({
        id: { type: 'string', format: 'uuid' },
        workflow: { type: 'string', enum: ['delivery', 'seller', 'demand'] },
        status: {
          type: 'string',
          enum: ['completed', 'degraded', 'insufficient_data', 'failed'],
          description:
            'degraded: o modelo falhou e os números valem. insufficient_data: a amostra não ' +
            'bastou e o modelo não foi chamado. failed: erro inesperado.',
        },
        startedAt: { type: 'string', format: 'date-time' },
        finishedAt: { type: 'string', format: 'date-time' },
        durationMs: number,
        model: nullableString,
        errorMessage: {
          ...nullableString,
          description:
            'Mensagem controlada e segura; o detalhe técnico fica só no log do servidor.',
        },
        summary: { ...nullableString, description: 'Resumo escrito pelo modelo, se houve.' },
      }),
      AnalysisDetail: {
        type: 'object',
        required: ['id', 'workflow', 'status', 'request', 'result'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          workflow: { type: 'string', enum: ['delivery', 'seller', 'demand'] },
          status: {
            type: 'string',
            enum: ['completed', 'degraded', 'insufficient_data', 'failed'],
          },
          startedAt: { type: 'string', format: 'date-time' },
          finishedAt: { type: 'string', format: 'date-time' },
          durationMs: number,
          model: nullableString,
          errorMessage: nullableString,
          summary: nullableString,
          request: {
            type: 'object',
            additionalProperties: true,
            description: 'Filtros e períodos pedidos.',
          },
          result: {
            type: 'object',
            nullable: true,
            additionalProperties: true,
            description:
              'O relatório do workflow (DeliveryAnalysisReport, SellerAnalysisReport ou ' +
              'DemandAnalysisReport). Null em execuções failed.',
          },
        },
      },
      DemandPeriodTotals: object({
        from: { type: 'string', description: 'Primeiro dia, inclusivo (YYYY-MM-DD).' },
        to: { type: 'string', description: 'Último dia, inclusivo (YYYY-MM-DD).' },
        days: number,
        activeDays: { ...number, description: 'Dias com ao menos um pedido.' },
        activeDayPercent: {
          ...number,
          description: 'Cobertura dos dados: activeDays / days, em %.',
        },
        orders: number,
        items: number,
        revenue: number,
        averageTicket: nullableNumber,
        itemsPerDay: number,
        ordersPerDay: number,
      }),
      DemandVariation: object({
        current: number,
        comparison: number,
        change: { ...number, description: 'current - comparison.' },
        changePercent: {
          ...nullableNumber,
          description: 'Null quando a base (comparison) é zero: não existe percentual sobre zero.',
        },
      }),
      DemandCategoryMove: object({
        category: { type: 'string', description: 'Nome original (ex.: "cama_mesa_banho").' },
        categoryEnglish: nullableString,
        currentItems: number,
        comparisonItems: number,
        change: { ...number, description: 'Em itens.' },
        changePercent: {
          ...nullableNumber,
          description: 'Null em categoria nova ou que sumiu, ou com base pequena.',
        },
        shareOfTotalChange: {
          ...nullableNumber,
          description:
            '% da variação total de itens que a categoria explica; negativo = contra o movimento geral.',
        },
        currentShare: number,
        comparisonShare: number,
        shareChangePp: {
          ...number,
          description: 'Mudança de participação, em pontos percentuais.',
        },
        status: { type: 'string', enum: ['new', 'gone', 'regular'] },
      }),
      DemandSeriesPoint: object({
        month: { type: 'string', description: 'Ex.: "2018-01" (UTC).' },
        orders: number,
        items: number,
        revenue: number,
        activeDays: number,
        partial: { type: 'boolean', description: 'O mês não está inteiro dentro do período.' },
      }),
      DemandVariations: object({
        current: ref('DemandPeriodTotals'),
        comparison: ref('DemandPeriodTotals'),
        overall: object({
          orders: ref('DemandVariation'),
          items: ref('DemandVariation'),
          revenue: ref('DemandVariation'),
          averageTicket: { ...ref('DemandVariation'), nullable: true },
          itemsPerDay: ref('DemandVariation'),
          direction: { type: 'string', enum: ['growth', 'decline', 'stable'] },
        }),
        categories: {
          ...object({
            topGainers: { type: 'array', items: ref('DemandCategoryMove') },
            topLosers: { type: 'array', items: ref('DemandCategoryMove') },
            topShareShifts: { type: 'array', items: ref('DemandCategoryMove') },
            top3ShareOfMovement: nullableNumber,
            uncategorizedItems: object({ current: number, comparison: number }),
            analyzedCategories: number,
          }),
          nullable: true,
          description: 'Null quando a análise é de uma categoria só.',
        },
        series: object({
          current: { type: 'array', items: ref('DemandSeriesPoint') },
          comparison: { type: 'array', items: ref('DemandSeriesPoint') },
        }),
        context: object({
          sameSeason: { type: 'boolean' },
          durationMismatch: { type: 'boolean' },
          thinCoverage: { type: 'boolean' },
        }),
        limitations: { type: 'array', items: { type: 'string' } },
      }),
      DemandAnalysisReport: object({
        category: { ...nullableString, description: 'Categoria analisada; null = todas.' },
        totals: object({
          current: ref('DemandPeriodTotals'),
          comparison: ref('DemandPeriodTotals'),
        }),
        variations: {
          ...ref('DemandVariations'),
          nullable: true,
          description:
            'Variações, ranking de categorias, série mensal e contexto, calculados em código. É null ' +
            'só quando a amostra é insuficiente. Continua preenchido quando degraded está preenchido. ' +
            'Mostra associação com o período, não causa nem previsão.',
        },
        sufficiency: object({
          status: { type: 'string', enum: ['sufficient', 'limited', 'insufficient'] },
          isSufficient: { type: 'boolean' },
          reasons: { type: 'array', items: { type: 'string' } },
        }),
        analysis: {
          type: 'object',
          nullable: true,
          additionalProperties: true,
          description:
            'summary, findings[], recommendations[] e limitations[]. É null quando sufficiency.status ' +
            'é insufficient (a IA não é chamada) ou quando degraded está preenchido.',
        },
        degraded: {
          type: 'object',
          nullable: true,
          properties: { reason: { type: 'string' } },
          description:
            'Preenchido quando o modelo falhou (indisponível ou saída inválida): analysis é null, ' +
            'mas totals e variations continuam válidas.',
        },
      }),
    },
  },
};
