


(function(core){
'use strict';
const { NEUTRAL_DEFAULTS, MODU_DEFAULTS, setDefaults, getDefaults, listeners, store, msgDate, now, setClock,
  phoneRoot, canPickFolder, EMOTIONS, splitBubbles, dropFinalStop, splitParts, photoTags, keepTag, tidyCJK, parseReply,
  splitEmotion, parseMemoryFile, readMemory, addMemory, editMemory, pinMemory, deleteMemory, readPngTexts,
  normaliseCard, readCardFile, parseChat, chooseCaiChat, stageImport, buildStoreFiles, saveImport, loadStaged,
  setPronouns, loadFromDir, loadDemo, greetingFor, appendToChat, setAvatar, pronouns, loadContacts, current,
  openContact, canOpenWithoutAsking, removeContact, firstRun, firstCompanion, addBesideCard, presetSwitch, records, lifeTypes, myRecords, myStoreInfo, myStoreFiles,
  restoreMyStore, herProfile, loadHerProfile, setHerProfile, userName, herPronouns, refreshLife, logEvent, eventList, noticeRules, chatCardKind, addChatCard, sessionList, beginSession,
  holdSession, endSession, turn, shareWith, knownList, personaState, bridge, bridgeConnect,
  publish, setPhase, PRESENCE, setDayPlan, presence, updatePresence, wakeAt, setPresence, setBodyModel, bodyModel, chatLanguage,
  modelTuning, contextBlocks, setContextBlock, resetContextBlocks, buildContext, chatSignals, assemble, callModel,
  testConnection, checkCardArrived, listModels, normEndpoint, serviceOf, MODEL_SERVICES, memoryJob, deriveMemory, importMemory, dayMemory, calendarDays, awayTold, send, togetherSince, localModelAddress,
  DEFAULT_SETTINGS, loadSettings, saveSettings, CORE_VERSION, setEnv, param, params, state, jobs, bell, day, memorySource,
  prompt, prompts, layers, regex, chapters, calibrate, exportCard, answerPronoun, unusedParts, guessPronoun, parsePreset, presetLayer,
  moduDefaults, loreSelect, currentState, lunarDate, solarTerm, ticker, reach, sideCall, calls, sideSettings, useSettings, currentSettings, loadReach, saveReach, paused, lead } = core;


globalThis.ModuCore = {
  get version(){ return CORE_VERSION; },
  EMOTIONS, store, on(f){ listeners.add(f); return () => listeners.delete(f); },
  
  readPngTexts, normaliseCard, readCardFile, parseChat, stageImport, chooseCaiChat, buildStoreFiles, saveImport, loadStaged,
  newCard: core.newCard,   
  loadFromDir, loadDemo, appendToChat, phoneRoot, canPickFolder,
  
  get contacts(){ return core.contacts; }, get currentId(){ return core.currentId; }, set ephemeral(v){ core.ephemeral = v; },
  
  get folderData(){ return core.folderData ? core.clone(core.folderData) : null; },
  
  get cardsRead(){ return core.cardsRead; },
  
  get paramsRead(){ return core.paramsRead; }, get defaultsRead(){ return core.defaultsRead; },
  loadContacts, openContact, removeContact, canOpenWithoutAsking, current, setAvatar, setPronouns, msgDate,
  
  firstRun, greetingFor, firstCompanion,
  get firstRunError(){ return core.firstRunError || ''; },   
  get firstRunDetail(){ return core.firstRunDetail || ''; },   
  
  storageCheck: core.storageCheck, saveFailure: core.saveFailure,
  get contactsUnread(){ return core.isUnread(); },   
  
  records,
  
  
  myRecords, get myStore(){ return myStoreInfo(); }, myStoreFiles, restoreMyStore, shareWith, knownList,
  
  readMemory, parseMemoryFile, deriveMemory, memoryJob, addMemory, editMemory, deleteMemory, pinMemory,
  
  
  importMemory, calendarDays,
  
  dayMemory,
  
  awayTold,
  
  
  
  messageParts: core.messageParts,
  
  answersHer: core.answersHer,
  pronouns, assemble, buildContext, chatSignals, contextBlocks, setContextBlock, resetContextBlocks, modelTuning, personaState, refreshLife,
  
  personaNote: core.personaNote, get personaRead(){ return core.personaRead; },
  
  lifeTypes,
  
  logEvent, eventList,
  
  turn, beginSession, holdSession, endSession, get sessions(){ return sessionList(); }, addChatCard, chatCardKind,
  
  noticeRules,
  get lastContext(){ return core.lastContext; }, splitEmotion, parseReply, splitBubbles, splitParts, photoTags, keepTag, dropFinalStop, chatLanguage, tidyCJK, callModel, testConnection, send, togetherSince,
  
  publish, setPhase, bridgeConnect, bridge, presence, setPresence, PRESENCE, now, setClock, setDayPlan, setBodyModel, bodyModel,
  
  updatePresence, wakeAt,
  
  DEFAULT_SETTINGS, loadSettings, saveSettings, localModelAddress,
  
  setEnv,
  
  checkCardArrived,
  
  
  get modelServices(){ return MODEL_SERVICES.map(s => Object.freeze(Object.assign({}, s))); }, normEndpoint, serviceOf, listModels,
  
  NEUTRAL_DEFAULTS, MODU_DEFAULTS, setDefaults, getDefaults,
  
  
  param, params, state, jobs, bell, day, memorySource, prompt, prompts, layers,
  
  
  
  regex, moduDefaults, parsePreset, presetLayer, loreSelect, calibrate, chapters, exportCard, unusedParts, guessPronoun, answerPronoun,
  loreBooks: () => core.loreBooks(),   
  
  cardLayer: core.cardLayer,
  currentState, calendar: { lunar: lunarDate, term: solarTerm },
  
  addBesideCard, presetSwitch,
  
  herProfile, loadHerProfile, setHerProfile, userName, herPronouns,
  
  
  clock: ticker, reach, sideCall, calls, sideSettings, useSettings, loadReach, saveReach, paused, lead,
  
  
  currentSettings,
  
  door: core.door, minds: core.minds,
  
  logs: core.logs,
  
  chatOf: core.chatOf,
  
  requestMoved: core.requestMoved,
  
  home: core.home,
  
  
  chatEdit: core.chatEdit,
};
delete globalThis[Symbol.for('modu.core')];   
})(globalThis[Symbol.for('modu.core')]);
