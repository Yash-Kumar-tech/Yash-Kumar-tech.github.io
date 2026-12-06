export type ReadingStatus = 'To Read' | 'Reading' | 'Read';
export type ReadingType = 'Paper' | 'Book' | 'Article';

export interface ReadingItem {
  id: string;
  slug: string;
  title: string;
  author: string;
  status: ReadingStatus;
  tags: string[];
  description?: string;
  url?: string;
  year?: number;
  type?: ReadingType;
  pubDate?: Date;
  readingTime?: string;
  series?: {
    name: string;
    order: number;
  };
}
