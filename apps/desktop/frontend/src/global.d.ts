declare module "*.css" {
  const content: { [className: string]: string };
  export default content;
}

declare module "search-query-parser" {
  export interface SearchParserOptions {
    keywords?: string[];
    ranges?: string[];
    tokenize?: boolean;
    alwaysArray?: boolean;
    offsets?: boolean;
  }

  export interface SearchParserOffset {
    text?: string;
    keyword?: string;
    value?: string;
    offsetStart: number;
    offsetEnd: number;
  }

  export interface SearchParserResult {
    text?: string | string[];
    offsets?: SearchParserOffset[];
    exclude?: Record<string, string | string[]>;
    [key: string]: any;
  }

  export function parse(query: string, options?: SearchParserOptions): SearchParserResult | string;
  export function stringify(parsed: SearchParserResult | string, options?: SearchParserOptions): string;
}

