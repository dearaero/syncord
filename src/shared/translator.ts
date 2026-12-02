/**
 * Message Translator: a fixed, pinned model the main process downloads from
 * Syncord's own update host and verifies before the page may read it.
 *
 * Nothing in this contract names a URL or a path. Files are addressed by their
 * index in `TRANSLATOR_FILES`, and every part is checked against the sha256
 * below, which ships inside the signed bundle. Source: Xenova/m2m100_418M at
 * revision 9c374f0b (MIT), q8 ONNX export, plus ONNX Runtime Web's WASM binary.
 */
export const TRANSLATOR_IPC={STATUS:'Syncord_TRANSLATOR_STATUS',DOWNLOAD:'Syncord_TRANSLATOR_DOWNLOAD',READ:'Syncord_TRANSLATOR_READ',REMOVE:'Syncord_TRANSLATOR_REMOVE'} as const;
export const TRANSLATOR_MODEL='m2m100-418m-q8-1';
export const TRANSLATOR_HOST='https://api.syncord.pro/v1/translator';
/** Largest slice one READ returns; the page asks again with the next offset. */
export const TRANSLATOR_READ_CHUNK=8*1024*1024;
export type TranslatorPart=readonly [name:string,size:number,sha256:string];
export type TranslatorFile={name:string;size:number;sha256:string;parts:readonly TranslatorPart[]};
export const TRANSLATOR_FILES:readonly TranslatorFile[]=[
 {name:"config.json",size:908,sha256:"1dbdf77ddc7809acd4c54ccf0eab46f840b40174afb1b6f6de8787244e832938",parts:[["f0p0.bin",908,"1dbdf77ddc7809acd4c54ccf0eab46f840b40174afb1b6f6de8787244e832938"]]},
 {name:"generation_config.json",size:233,sha256:"722210dd0bee7bef4e8e7f9a8574d8c56a2dfff723d73f390ce67892740b9009",parts:[["f1p0.bin",233,"722210dd0bee7bef4e8e7f9a8574d8c56a2dfff723d73f390ce67892740b9009"]]},
 {name:"tokenizer.json",size:7988527,sha256:"03d9e111731c2d71f39a2c2a88499743e4c251385d07f0384b4349a23ba54363",parts:[["f2p0.bin",7988527,"03d9e111731c2d71f39a2c2a88499743e4c251385d07f0384b4349a23ba54363"]]},
 {name:"tokenizer_config.json",size:1813,sha256:"bacfd4b9da25a61e01f17abe660465f616c9a1a3f5e23ab9ad3326c3788f2d9f",parts:[["f3p0.bin",1813,"bacfd4b9da25a61e01f17abe660465f616c9a1a3f5e23ab9ad3326c3788f2d9f"]]},
 {name:"special_tokens_map.json",size:1559,sha256:"009ea667e0ca903c10dac22cf7ae3a3a0b173ff33f8c64154fddd8c043805622",parts:[["f4p0.bin",1559,"009ea667e0ca903c10dac22cf7ae3a3a0b173ff33f8c64154fddd8c043805622"]]},
 {name:"onnx/encoder_model_quantized.onnx",size:287856370,sha256:"13a94e354a9140764eb81102d77d3ec6952d796e6f113c651eeb3c3443da0386",parts:[["f5p0.bin",104857600,"54f5045ea7ff3050bac2175325292f4cd87e669b306ca074fd24e53022b622bd"],["f5p1.bin",104857600,"691c79c4ba98ac1b5dfe74c16bacb5ac5e498b7f7fb270e6d25a35f120b68d7e"],["f5p2.bin",78141170,"602c2d8da2eeb5d71544f0281aa1cf724dae8ff238da34d046dc6e8ecc08acb8"]]},
 {name:"onnx/decoder_model_merged_quantized.onnx",size:344128178,sha256:"007654bcabb6cea6fd3bde34ce933137b431330b3755781145d7b6906270b45a",parts:[["f6p0.bin",104857600,"497fb0490cd620603f3209934cb37c519b490df8964e4c012fbf5af08f49aa6e"],["f6p1.bin",104857600,"415f09ce6de6f2164532324a5f2a6ee884cfe020f4dfe4643008b0dfde5798c0"],["f6p2.bin",104857600,"9f51910cdda7e251de6bdf59184dd4a61fd906a6235d99dcda431d91a1cc34c6"],["f6p3.bin",29555378,"8f3a3953ccf9d8a054eb03b1e957e3d4fbb0a58c4758a5728b2a032edc0ed17e"]]},
 {name:"ort-wasm-simd-threaded.wasm",size:14264838,sha256:"06ba057753da3847e4c24f02d91ab133455b0817c69a44993a9a53a2146df9e3",parts:[["f7p0.bin",14264838,"06ba057753da3847e4c24f02d91ab133455b0817c69a44993a9a53a2146df9e3"]]},
];
export const TRANSLATOR_TOTAL=TRANSLATOR_FILES.reduce((sum,file)=>sum+file.size,0);
export type TranslatorPhase='missing'|'downloading'|'ready'|'error';
export type TranslatorStatus={phase:TranslatorPhase;received:number;total:number;error?:string};
export type TranslatorBridge={
 status():Promise<TranslatorStatus>;
 download():Promise<TranslatorStatus>;
 read(file:number,offset:number):Promise<ArrayBuffer>;
 remove():Promise<TranslatorStatus>;
};
export function translatorFileIndex(value:unknown):number {if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0||value>=TRANSLATOR_FILES.length)throw Error('translator.invalid');return value;}
export function translatorOffset(value:unknown,file:number):number {const size=TRANSLATOR_FILES[file]?.size??0;if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0||value>=size)throw Error('translator.invalid');return value;}
