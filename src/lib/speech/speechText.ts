/** 把伙伴回复整理成适合朗读的纯文本：去掉 Markdown、链接、表情与全部标点符号（用空格自然停顿），避免 TTS 读出标点 */
export function toSpeakableText(text: string): string {
  return (text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[*_`#>|~～]/g, '')
    .replace(/^\s*[-+]\s+/gm, '')
    .replace(/\p{Extended_Pictographic}\uFE0F?/gu, '')
    .replace(/[，。！？、；：""''「」『』《》【】（）()—…·,.!?;:'"\[\]{}\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
