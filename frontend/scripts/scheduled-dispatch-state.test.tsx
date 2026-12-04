import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { APP_NAV_GROUPS, getAppRouteTitle } from "../src/features/navigation/appNavigation.ts";
import {
  applyInstanceToDraft,
  applyTemplateToDraft,
  buildScheduledDispatchTemplatePayload,
  calculateScheduledDispatchPreview,
  canCancelScheduledDispatch,
  createEmptyScheduledDispatchButton,
  createInitialScheduledDispatchDraft,
  filterScheduledDispatchGroups,
  isSafeMediaUrl,
  isTemplateMediaUrl,
  MAX_SCHEDULED_DISPATCH_BUTTONS,
  normalizeScheduledDispatchDelay,
  normalizeScheduledDispatchPauseEveryCount,
  normalizeScheduledDispatchPhones,
  resetScheduledDispatchDraftAfterSubmit,
  resolveScheduledDispatchDelayRange,
  resolveScheduledDispatchIso,
  resolveScheduledDispatchTargetLabel,
  SCHEDULED_DISPATCH_STATUS_LABELS,
  validateScheduledDispatchDraft,
  type ScheduledDispatchGroup,
  type ScheduledDispatchTemplate,
} from "../src/features/scheduled-dispatch/state.ts";
import {
  buildScheduledDispatchCampaignSummaries,
  HISTORY_PAGE_SIZE,
  sortScheduledDispatchHistory,
} from "../src/features/scheduled-dispatch/history.ts";
import {
  formatScheduledDispatchDateTime,
  pruneScheduledDispatchSelectedGroupJids,
  resolveScheduledDispatchUploadContentType,
  SCHEDULED_DISPATCH_CONTENT_TYPE_LABELS,
  SCHEDULED_DISPATCH_DELIVERY_MODE_LABELS,
  SCHEDULED_DISPATCH_HISTORY_CONTENT_TYPE_LABELS,
  SCHEDULED_DISPATCH_STATUS_TONE_CLASS_NAMES,
} from "../src/features/scheduled-dispatch/presentation.ts";
import { resolveScheduledDispatchSubmitError } from "../src/features/scheduled-dispatch/submission.ts";

const groups: ScheduledDispatchGroup[] = [
  {
    instanceId: "instance-a",
    jid: "120363000001@g.us",
    name: "Grupo Vendas",
    lastMessageAt: "2026-06-16T10:00:00.000Z",
    updatedAt: "2026-06-16T10:30:00.000Z",
  },
  {
    instanceId: "instance-a",
    jid: "120363000002@g.us",
    name: "Financeiro",
    lastMessageAt: "2026-06-16T08:00:00.000Z",
    updatedAt: "2026-06-16T08:10:00.000Z",
  },
];

test("scheduled dispatch route is exposed in navigation and metadata", () => {
  const operationGroup = APP_NAV_GROUPS.find((group) => group.label === "Operação");
  assert.ok(operationGroup?.items.some((item) => item.name === "Disparos" && item.path === "/disparos"));
  assert.equal(getAppRouteTitle("/disparos"), "Disparos");
});

test("instance changes clear previous group selection and uploaded media", () => {
  const initial = {
    ...createInitialScheduledDispatchDraft(new Date("2026-06-16T09:00:00.000Z")),
    instanceId: "instance-a",
    groupJids: ["120363000001@g.us"],
    mediaUrl: "/api/scheduled-dispatches/media/instance-a/media-a/banner.png",
    mediaFileName: "banner.png",
    body: "Campanha",
  };
  const next = applyInstanceToDraft(initial, "instance-b");
  assert.equal(next.instanceId, "instance-b");
  assert.deepEqual(next.groupJids, []);
  assert.equal(next.mediaUrl, "");
  assert.equal(next.mediaFileName, "");
  assert.equal(next.body, "Campanha");
  assert.equal(next.numberDelaySeconds, "0");
  assert.equal(next.numberDelayMinSeconds, "0");
  assert.equal(next.numberDelayMaxSeconds, "0");
  assert.equal(next.groupDelaySeconds, "0");
  assert.equal(next.groupDelayMinSeconds, "0");
  assert.equal(next.groupDelayMaxSeconds, "0");
  assert.equal(next.pauseEveryCount, "0");
  assert.equal(next.pauseDurationSeconds, "0");
});

test("successful scheduled dispatch reset clears previous recipients and content", () => {
  const submitted = {
    ...createInitialScheduledDispatchDraft(new Date("2026-06-16T09:00:00.000Z")),
    instanceId: "instance-a",
    targetType: "group" as const,
    phonesText: "5511999999999",
    groupJids: ["120363000001@g.us", "120363000002@g.us"],
    numberDelayMinSeconds: "80",
    numberDelayMaxSeconds: "90",
    groupDelayMinSeconds: "80",
    groupDelayMaxSeconds: "90",
    pauseEveryCount: "10",
    pauseDurationSeconds: "120",
    contentType: "image" as const,
    body: "Mensagem enviada",
    mediaUrl: "/api/scheduled-dispatches/media/instance-a/media-a/banner.png",
    mediaFileName: "banner.png",
    buttons: [{ text: "Abrir", url: "https://example.com" }],
    deliveryMode: "immediate" as const,
  };

  // Horario local: o draft usa datetime-local e o resultado nao pode depender do
  // fuso da maquina (com instante UTC o teste falhava em runner UTC do CI).
  const resetBase = new Date(2026, 5, 16, 10, 0, 0);
  const next = resetScheduledDispatchDraftAfterSubmit(submitted, resetBase);

  assert.equal(next.instanceId, "instance-a");
  assert.equal(next.targetType, "group");
  assert.equal(next.phonesText, "");
  assert.deepEqual(next.groupJids, []);
  assert.equal(next.numberDelayMinSeconds, "0");
  assert.equal(next.numberDelayMaxSeconds, "0");
  assert.equal(next.groupDelayMinSeconds, "0");
  assert.equal(next.groupDelayMaxSeconds, "0");
  assert.equal(next.pauseEveryCount, "0");
  assert.equal(next.pauseDurationSeconds, "0");
  assert.equal(next.contentType, "text");
  assert.equal(next.body, "");
  assert.equal(next.mediaUrl, "");
  assert.equal(next.mediaFileName, "");
  assert.deepEqual(next.buttons, []);
  assert.equal(next.deliveryMode, "scheduled");
  assert.equal(next.scheduledAt, "2026-06-16T10:15");
});

test("phone parsing removes separators and duplicates", () => {
  assert.deepEqual(normalizeScheduledDispatchPhones("+55 (11) 99999-1234\n5511999991234,1188887777,1198765432"), ["5511999991234", "551188887777", "551198765432"]);
  assert.equal(normalizeScheduledDispatchDelay("15"), 15);
  assert.equal(normalizeScheduledDispatchDelay(""), 0);
  assert.deepEqual(resolveScheduledDispatchDelayRange({ fixedSeconds: "15", minSeconds: "", maxSeconds: "" }), { fixedSeconds: 15, minSeconds: 15, maxSeconds: 15 });
  assert.deepEqual(resolveScheduledDispatchDelayRange({ fixedSeconds: "0", minSeconds: "80", maxSeconds: "90" }), { fixedSeconds: 0, minSeconds: 80, maxSeconds: 90 });
  assert.equal(normalizeScheduledDispatchPauseEveryCount("3"), 3);
});

test("programmed pause preview estimates block pauses without initial pause", () => {
  const preview = calculateScheduledDispatchPreview({
    totalDestinations: 5,
    baseScheduledAt: new Date("2026-06-20T13:00:00.000Z"),
    delayMinSeconds: 10,
    delayMaxSeconds: 20,
    pauseEveryCount: 2,
    pauseDurationSeconds: 60,
  });
  assert.equal(preview.estimatedPauseCount, 2);
  assert.equal(preview.estimatedMinFinishAt.toISOString(), "2026-06-20T13:02:40.000Z");
  assert.equal(preview.estimatedMaxFinishAt.toISOString(), "2026-06-20T13:03:20.000Z");
  assert.equal(preview.estimatedFinishAt.toISOString(), "2026-06-20T13:03:20.000Z");
});

test("global scheduled dispatch templates apply only content fields", () => {
  const draft = {
    ...createInitialScheduledDispatchDraft(new Date("2026-06-16T09:00:00.000Z")),
    instanceId: "instance-a",
    targetType: "number" as const,
    phonesText: "5511999991234",
    numberDelaySeconds: "30",
    pauseEveryCount: "5",
    pauseDurationSeconds: "120",
    deliveryMode: "scheduled" as const,
    scheduledAt: "2026-06-20T13:00",
  };
  const template: ScheduledDispatchTemplate = {
    id: "template-a",
    name: "Oferta Global",
    contentType: "IMAGE",
    body: "Legenda global",
    mediaUrl: "/api/scheduled-dispatch-templates/media/media-a/banner.png",
    mediaFileName: "banner.png",
    buttons: [{ text: "Abrir", url: "https://example.com" }],
    createdAt: "2026-06-16T09:00:00.000Z",
    updatedAt: "2026-06-16T09:00:00.000Z",
  };

  const next = applyTemplateToDraft(draft, template);
  assert.equal(next.instanceId, "instance-a");
  assert.equal(next.targetType, "number");
  assert.equal(next.phonesText, "5511999991234");
  assert.equal(next.numberDelaySeconds, "30");
  assert.equal(next.pauseEveryCount, "5");
  assert.equal(next.pauseDurationSeconds, "120");
  assert.equal(next.scheduledAt, "2026-06-20T13:00");
  assert.equal(next.contentType, "image");
  assert.equal(next.body, "Legenda global");
  assert.equal(next.mediaUrl, "/api/scheduled-dispatch-templates/media/media-a/banner.png");
  assert.equal(next.buttons[0].clientId?.startsWith("scheduled-dispatch-button-"), true);
  assert.deepEqual(next.buttons.map(({ text, url }) => ({ text, url })), [{ text: "Abrir", url: "https://example.com" }]);
  assert.equal(isTemplateMediaUrl(next.mediaUrl), true);
  assert.equal(isSafeMediaUrl(next.mediaUrl), true);
});

test("scheduled dispatch template payload serializes current content snapshot", () => {
  const draft = {
    ...createInitialScheduledDispatchDraft(new Date("2026-06-16T09:00:00.000Z")),
    contentType: "text" as const,
    body: "  Mensagem recorrente  ",
    mediaUrl: "/api/scheduled-dispatch-templates/media/media-a/banner.png",
    mediaFileName: "banner.png",
    buttons: [{ text: " Abrir ", url: " https://example.com/oferta " }],
  };

  assert.deepEqual(buildScheduledDispatchTemplatePayload(draft, " Template A "), {
    name: "Template A",
    contentType: "text",
    body: "Mensagem recorrente",
    mediaUrl: null,
    mediaFileName: null,
    buttons: [{ text: "Abrir", url: "https://example.com/oferta" }],
  });
});

test("scheduled dispatch template payload keeps current dispatch media", () => {
  const draft = {
    ...createInitialScheduledDispatchDraft(new Date("2026-06-16T09:00:00.000Z")),
    contentType: "image" as const,
    body: "  Legenda com midia  ",
    mediaUrl: "/api/scheduled-dispatches/media/instance-a/media-a/banner.png",
    mediaFileName: "banner.png",
    buttons: [],
  };

  assert.deepEqual(buildScheduledDispatchTemplatePayload(draft, " Template Midia "), {
    name: "Template Midia",
    contentType: "image",
    body: "Legenda com midia",
    mediaUrl: "/api/scheduled-dispatches/media/instance-a/media-a/banner.png",
    mediaFileName: "banner.png",
    buttons: [],
  });
});

test("group filtering and submit validation enforce selected groups", () => {
  assert.deepEqual(filterScheduledDispatchGroups(groups, "vendas").map((group) => group.jid), ["120363000001@g.us"]);
  assert.deepEqual(filterScheduledDispatchGroups(groups, "120363000002").map((group) => group.name), ["Financeiro"]);

  const invalidDraft = {
    ...createInitialScheduledDispatchDraft(new Date("2026-06-16T09:00:00.000Z")),
    instanceId: "instance-a",
    targetType: "group" as const,
    body: "Mensagem pronta",
    groupJids: [],
  };
  const invalidResult = validateScheduledDispatchDraft(invalidDraft);
  assert.equal(invalidResult.canSubmit, false);
  assert.equal(invalidResult.groupJids, "Selecione ao menos um grupo valido.");

  const validResult = validateScheduledDispatchDraft({
    ...invalidDraft,
    groupJids: ["120363000001@g.us", "120363000002@g.us"],
    groupDelaySeconds: "12",
  });
  assert.equal(validResult.canSubmit, true);
});

test("composer validation supports multi-number, local media upload, and immediate scheduling rules", () => {
  const base = {
    ...createInitialScheduledDispatchDraft(new Date("2026-06-16T09:00:00.000Z")),
    instanceId: "instance-a",
    targetType: "number" as const,
    phonesText: "5511999991234\n5511888887777",
  };

  const textInvalid = validateScheduledDispatchDraft({
    ...base,
    contentType: "text",
    body: "",
    mediaUrl: "",
  });
  assert.equal(textInvalid.canSubmit, false);
  assert.equal(textInvalid.body, "Escreva a mensagem do disparo.");

  const imageInvalid = validateScheduledDispatchDraft({
    ...base,
    contentType: "image",
    body: "Legenda opcional",
    mediaUrl: "",
  });
  assert.equal(imageInvalid.canSubmit, false);
  assert.equal(imageInvalid.mediaUrl, "Envie uma imagem local para o disparo.");

  const videoValid = validateScheduledDispatchDraft({
    ...base,
    contentType: "video",
    body: "Legenda de video",
    mediaUrl: "/api/scheduled-dispatches/media/instance-a/media-1/video.mp4",
    mediaFileName: "video.mp4",
  });
  assert.equal(videoValid.canSubmit, true);

  const textWithButtonValid = validateScheduledDispatchDraft({
    ...base,
    contentType: "text",
    body: "Oferta com clique",
    buttons: [{ text: "Abrir oferta", url: "https://example.com/oferta" }],
  });
  assert.equal(textWithButtonValid.canSubmit, true);

  const invalidButtonUrl = validateScheduledDispatchDraft({
    ...base,
    contentType: "image",
    body: "Legenda",
    mediaUrl: "/api/scheduled-dispatches/media/instance-a/media-2/banner.png",
    buttons: [{ text: "Abrir", url: "ftp://example.com" }],
  });
  assert.equal(invalidButtonUrl.canSubmit, false);
  assert.equal(invalidButtonUrl.buttons, "Informe uma URL http/https valida no botao 1.");

  const videoWithButtonValid = validateScheduledDispatchDraft({
    ...base,
    contentType: "video",
    body: "Legenda",
    mediaUrl: "/api/scheduled-dispatches/media/instance-a/media-3/video.mp4",
    buttons: [{ text: "Abrir", url: "https://example.com" }],
  });
  assert.equal(videoWithButtonValid.canSubmit, true);

  const tooManyButtonsInvalid = validateScheduledDispatchDraft({
    ...base,
    contentType: "text",
    body: "Campanha",
    buttons: Array.from({ length: MAX_SCHEDULED_DISPATCH_BUTTONS + 1 }, (_, index) => ({ text: `Botao ${index + 1}`, url: `https://example.com/${index + 1}` })),
  });
  assert.equal(tooManyButtonsInvalid.canSubmit, false);
  assert.equal(tooManyButtonsInvalid.buttons, `Adicione no maximo ${MAX_SCHEDULED_DISPATCH_BUTTONS} botoes URL.`);

  const scheduledMissingDate = validateScheduledDispatchDraft({
    ...base,
    contentType: "text",
    body: "Com data obrigatoria",
    deliveryMode: "scheduled",
    scheduledAt: "",
  });
  assert.equal(scheduledMissingDate.canSubmit, false);
  assert.equal(scheduledMissingDate.scheduledAt, "Informe uma data e hora validas.");

  const immediateValid = validateScheduledDispatchDraft({
    ...base,
    contentType: "image",
    body: "",
    mediaUrl: "/api/scheduled-dispatches/media/instance-a/media-4/banner.png",
    mediaFileName: "banner.png",
    deliveryMode: "immediate",
    scheduledAt: "",
  });
  assert.equal(immediateValid.canSubmit, true);

  const immediateIso = resolveScheduledDispatchIso({
    ...base,
    contentType: "text",
    body: "Agora",
    mediaUrl: "",
    deliveryMode: "immediate",
  }, new Date("2026-06-16T10:00:00.000Z"));
  assert.equal(immediateIso, "2026-06-16T10:00:00.000Z");

  const invalidNumberDelay = validateScheduledDispatchDraft({
    ...base,
    contentType: "text",
    body: "Com atraso invalido",
    numberDelayMinSeconds: "-1",
  });
  assert.equal(invalidNumberDelay.canSubmit, false);
  assert.equal(invalidNumberDelay.numberDelaySeconds, "Informe uma faixa de atraso entre 0 e 86400 segundos.");

  const invalidDelayRange = validateScheduledDispatchDraft({
    ...base,
    contentType: "text",
    body: "Com faixa invalida",
    numberDelayMinSeconds: "90",
    numberDelayMaxSeconds: "80",
  });
  assert.equal(invalidDelayRange.canSubmit, false);
  assert.equal(invalidDelayRange.numberDelaySeconds, "O atraso maximo deve ser maior ou igual ao minimo.");

  const invalidPause = validateScheduledDispatchDraft({
    ...base,
    contentType: "text",
    body: "Pausa invalida",
    pauseEveryCount: "10001",
    pauseDurationSeconds: "1",
  });
  assert.equal(invalidPause.canSubmit, false);
  assert.equal(invalidPause.pauseEveryCount, "Informe uma pausa a cada entre 0 e 10000 envios.");
});

test("scheduled dispatch page keeps multi-target composer, group selection, and upload flow", () => {
  const source = fs.readFileSync(path.resolve(import.meta.dirname, "../src/pages/ScheduledDispatchPage.tsx"), "utf8");
  assert.match(source, /useScheduledDispatchGroups/);
  const groupsHookSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/useScheduledDispatchGroups.ts"), "utf8");
  assert.match(groupsHookSource, /api\.get<GroupListResponse>\("\/scheduled-dispatches\/groups", \{ params: \{ instanceId \} \}\)/);
  assert.match(source, /api\.post<GroupSyncResponse>\("\/scheduled-dispatches\/groups\/sync", \{ instanceId: draft\.instanceId \}\)/);
  assert.match(source, /api\.post<UploadMediaResponse>\("\/scheduled-dispatches\/media", form\)/);
  const destinationSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/ScheduledDispatchDestination.tsx"), "utf8");
  const templatesSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/ScheduledDispatchTemplates.tsx"), "utf8");
  const mediaSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/ScheduledDispatchMedia.tsx"), "utf8");
  const buttonsSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/ScheduledDispatchButtons.tsx"), "utf8");
  const rhythmSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/ScheduledDispatchRhythm.tsx"), "utf8");
  const summarySource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/ScheduledDispatchSummary.tsx"), "utf8");
  assert.match(source, /useScheduledDispatchInstances/);
  const instancesHookSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/useScheduledDispatchInstances.ts"), "utf8");
  assert.match(instancesHookSource, /instance\.status === "CONNECTED"/);
  assert.match(destinationSource, /Conecte uma instancia WhatsApp antes de criar disparos\./);
  assert.match(source, /useScheduledDispatchTemplates/);
  const templatesHookSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/useScheduledDispatchTemplates.ts"), "utf8");
  assert.match(templatesHookSource, /api\.get<TemplateListResponse>\("\/scheduled-dispatch-templates"/);
  assert.doesNotMatch(source, /api\.post<UploadMediaResponse>\("\/scheduled-dispatch-templates\/media", form\)/);
  assert.match(source, /api\.post<TemplateMutationResponse>\("\/scheduled-dispatch-templates", payload\)/);
  assert.match(source, /api\.patch<TemplateMutationResponse>\(`\/scheduled-dispatch-templates\/\$\{selectedTemplateId\}`, payload\)/);
  assert.match(source, /api\.delete\(`\/scheduled-dispatch-templates\/\$\{selectedTemplateId\}`\)/);
  assert.match(source, /applyTemplateToDraft/);
  assert.match(source, /buildScheduledDispatchTemplatePayload/);
  assert.match(source, /phones: draft\.targetType === "number" \? normalizeScheduledDispatchPhones\(draft\.phonesText\) : null/);
  assert.match(source, /groupJids: draft\.targetType === "group" \? draft\.groupJids : null/);
  assert.match(source, /numberDelaySeconds: draft\.targetType === "number" \? normalizeScheduledDispatchDelay\(draft\.numberDelayMinSeconds\) : null/);
  assert.match(source, /numberDelayMinSeconds: draft\.targetType === "number" \? normalizeScheduledDispatchDelay\(draft\.numberDelayMinSeconds\) : null/);
  assert.match(source, /numberDelayMaxSeconds: draft\.targetType === "number" \? normalizeScheduledDispatchDelay\(draft\.numberDelayMaxSeconds\) : null/);
  assert.match(source, /groupDelaySeconds: draft\.targetType === "group" \? normalizeScheduledDispatchDelay\(draft\.groupDelayMinSeconds\) : null/);
  assert.match(source, /groupDelayMinSeconds: draft\.targetType === "group" \? normalizeScheduledDispatchDelay\(draft\.groupDelayMinSeconds\) : null/);
  assert.match(source, /groupDelayMaxSeconds: draft\.targetType === "group" \? normalizeScheduledDispatchDelay\(draft\.groupDelayMaxSeconds\) : null/);
  assert.match(source, /pauseEveryCount: normalizeScheduledDispatchPauseEveryCount\(draft\.pauseEveryCount\)/);
  assert.match(source, /pauseDurationSeconds: normalizeScheduledDispatchDelay\(draft\.pauseDurationSeconds\)/);
  assert.match(source, /resolveScheduledDispatchSubmitError\(err\)/);
  assert.match(source, /Disparo salvo, mas nao foi possivel atualizar o historico agora\./);
  assert.match(source, /try \{\s*await loadHistory\(draft\.instanceId\);\s*\} catch \(historyError\)/s);
  assert.match(destinationSource, /type="checkbox"/);
  assert.match(source, /<ScheduledDispatchViewTabs/);
  const viewTabsSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/ScheduledDispatchViewTabs.tsx"), "utf8");
  assert.match(viewTabsSource, /onChange\("composer"\)/);
  assert.match(viewTabsSource, /onChange\("history"\)/);
  assert.match(viewTabsSource, /Envios/);
  assert.match(destinationSource, /max-h-64 overflow-y-auto/);
  assert.match(source, /from "\.\.\/features\/scheduled-dispatch\/history"/);
  assert.match(source, /<ScheduledDispatchHistoryPagination/);
  const paginationSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/ScheduledDispatchHistoryPagination.tsx"), "utf8");
  assert.match(paginationSource, /Pagina \{currentPage\} de \{totalPages\}/);
  assert.match(rhythmSource, /Ritmo de envio/);
  assert.match(templatesSource, /Templates globais/);
  assert.match(templatesSource, /Aplicar template/);
  assert.match(templatesSource, /Salvar como template/);
  assert.match(templatesSource, /Salvar como template guarda o conteudo atual do disparo, incluindo mensagem, midia e botoes\./);
  assert.doesNotMatch(source, /Midia de template/);
  assert.match(rhythmSource, /Delay aleatorio de numero \(s\)/);
  assert.match(rhythmSource, /Delay aleatorio ate numero \(s\)/);
  assert.match(rhythmSource, /Delay aleatorio de grupo \(s\)/);
  assert.match(rhythmSource, /Delay aleatorio ate grupo \(s\)/);
  assert.match(rhythmSource, /Pausar a cada/);
  assert.match(rhythmSource, /Pausar por \(s\)/);
  assert.match(rhythmSource, /Termino estimado/);
  assert.match(source, /buildScheduledDispatchCampaignSummaries/);
  assert.match(source, /api\.post<CancelCampaignResponse>\(`\/scheduled-dispatches\/campaigns\/\$\{summary\.campaignId\}\/cancel`\)/);
  assert.match(source, /Cancelar todos os disparos pendentes desta campanha\?/);
  assert.match(source, /<ScheduledDispatchCampaignSummaries/);
  const campaignSummariesSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/ScheduledDispatchCampaignSummaries.tsx"), "utf8");
  const historyListSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/ScheduledDispatchHistoryList.tsx"), "utf8");
  assert.match(campaignSummariesSource, /Cancelar campanha/);
  assert.match(historyListSource, /Campanha \{dispatch\.campaignId\.slice\(0, 8\)\}/);
  assert.match(mediaSource, /Midia da mensagem/);
  assert.match(mediaSource, /Ao salvar como template, esta midia vai junto\./);
  assert.match(mediaSource, /accept="image\/\*,video\/\*"/);
  assert.match(mediaSource, /Adicionar midia/);
  assert.match(mediaSource, /Remover midia/);
  assert.match(buttonsSource, /Botoes URL/);
  assert.match(buttonsSource, /Sem botoes\./);
  assert.match(summarySource, /Criar envio imediato/);
  assert.match(summarySource, /Salvar disparo agendado/);
  assert.match(source, /<ScheduledDispatchHistoryHeader/);
  const historyHeaderSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/scheduled-dispatch/ScheduledDispatchHistoryHeader.tsx"), "utf8");
  assert.match(historyHeaderSource, /Historico operacional/);
  assert.doesNotMatch(source, /\{dispatch\.body\}/);
  assert.doesNotMatch(source, /\$\{dispatch\.id\}-button-\$\{index\}/);
  assert.match(source, /<ScheduledDispatchHistoryList/);
  assert.match(historyListSource, /Cancelar job/);
  assert.match(historyHeaderSource, /Limpar historico/);
  assert.match(mediaSource, /video src=\{draft\.mediaUrl\} className=.*controls/s);
  assert.doesNotMatch(source, /eventSlug|renderContext|variaveis automaticas/i);
});

test("empty scheduled dispatch button factory starts blank", () => {
  const button = createEmptyScheduledDispatchButton();
  assert.match(button.clientId, /^scheduled-dispatch-button-/);
  assert.deepEqual({ text: button.text, url: button.url }, { text: "", url: "" });
});

test("scheduled dispatch history helpers expose status labels and cancellation rules", () => {
  assert.equal(SCHEDULED_DISPATCH_STATUS_LABELS.SCHEDULED, "Agendado");
  assert.equal(canCancelScheduledDispatch("SCHEDULED"), true);
  assert.equal(canCancelScheduledDispatch("PROCESSING"), false);
  assert.equal(resolveScheduledDispatchTargetLabel({
    id: "1",
    instanceId: "instance-a",
    targetType: "GROUP",
    recipientPhone: null,
    recipientJid: "120363000001@g.us",
    contentType: "TEXT",
    body: null,
    mediaUrl: null,
    buttons: [],
    campaignId: null,
    campaign: null,
    scheduledAt: "2026-06-16T10:00:00.000Z",
    status: "SCHEDULED",
    providerMessageId: null,
    failureCode: null,
    providerError: null,
    processedAt: null,
    createdAt: "2026-06-16T09:00:00.000Z",
    updatedAt: "2026-06-16T09:00:00.000Z",
  }), "120363000001@g.us");
});

test("scheduled dispatch history helpers preserve pagination, ordering, and campaign summaries", () => {
  assert.equal(HISTORY_PAGE_SIZE, 100);

  const campaign = {
    id: "campaign-a",
    instanceId: "instance-a",
    createdAt: "2026-06-16T09:00:00.000Z",
  };
  const base = {
    instanceId: "instance-a",
    targetType: "NUMBER" as const,
    recipientPhone: "5511999999999",
    recipientJid: null,
    contentType: "TEXT" as const,
    body: "Mensagem",
    mediaUrl: null,
    buttons: [],
    providerMessageId: null,
    failureCode: null,
    providerError: null,
    processedAt: null,
    updatedAt: "2026-06-16T09:00:00.000Z",
    campaignId: campaign.id,
    campaign,
  };
  const history = sortScheduledDispatchHistory([
    { ...base, id: "sent", status: "SENT" as const, scheduledAt: "2026-06-16T12:00:00.000Z", createdAt: "2026-06-16T09:02:00.000Z" },
    { ...base, id: "scheduled", status: "SCHEDULED" as const, scheduledAt: "2026-06-16T11:00:00.000Z", createdAt: "2026-06-16T09:01:00.000Z" },
    { ...base, id: "processing", status: "PROCESSING" as const, scheduledAt: "2026-06-16T10:00:00.000Z", createdAt: "2026-06-16T09:00:00.000Z" },
    { ...base, id: "cancelled", status: "CANCELLED" as const, scheduledAt: "2026-06-16T13:00:00.000Z", createdAt: "2026-06-16T09:03:00.000Z" },
  ]);

  assert.deepEqual(history.map((dispatch) => dispatch.id), ["processing", "scheduled", "sent", "cancelled"]);

  const [summary] = buildScheduledDispatchCampaignSummaries(history);
  assert.deepEqual(summary, {
    campaignId: campaign.id,
    total: 4,
    sent: 1,
    scheduled: 1,
    processing: 1,
    failed: 0,
    cancelled: 1,
    firstScheduledAt: "2026-06-16T10:00:00.000Z",
    lastScheduledAt: "2026-06-16T13:00:00.000Z",
    campaign,
  });
});

test("scheduled dispatch presentation helpers preserve upload, date, and selected-group behavior", () => {
  assert.equal(SCHEDULED_DISPATCH_CONTENT_TYPE_LABELS.image, "Imagem");
  assert.equal(SCHEDULED_DISPATCH_HISTORY_CONTENT_TYPE_LABELS.VIDEO, "Video");
  assert.equal(SCHEDULED_DISPATCH_DELIVERY_MODE_LABELS.scheduled, "Agendar");
  assert.match(SCHEDULED_DISPATCH_STATUS_TONE_CLASS_NAMES.FAILED, /text-red-800/);
  assert.equal(resolveScheduledDispatchUploadContentType({ type: "image/png" }), "image");
  assert.equal(resolveScheduledDispatchUploadContentType({ type: "video/mp4" }), "video");
  assert.equal(resolveScheduledDispatchUploadContentType({ type: "application/pdf" }), null);
  assert.equal(formatScheduledDispatchDateTime(null), "-");
  assert.match(formatScheduledDispatchDateTime("2026-06-16T12:00:00.000Z"), /16\/06\/2026/);
  assert.deepEqual(
    pruneScheduledDispatchSelectedGroupJids(groups, ["120363000001@g.us", "removed@g.us"]),
    ["120363000001@g.us"],
  );
});

test("scheduled dispatch submission errors preserve API messages and safe fallbacks", () => {
  assert.equal(resolveScheduledDispatchSubmitError(new Error("network down")), "Nao foi possivel salvar o disparo.");
  assert.equal(resolveScheduledDispatchSubmitError({ isAxiosError: true, response: { data: { error: "Instancia desconectada" } } }), "Instancia desconectada");
  assert.equal(resolveScheduledDispatchSubmitError({ isAxiosError: true, response: { data: { message: "Tente novamente" } } }), "Tente novamente");
  assert.equal(resolveScheduledDispatchSubmitError({ isAxiosError: true }), "Nao foi possivel salvar o disparo.");
});
