import { ArrowLeft, Megaphone } from 'lucide-react';

const NEW_SITE_URL = 'https://www.over.org.il/projects/ocal';

export function MigrationBanner() {
  return (
    <div className="bg-amber-400 text-amber-950 border-b border-amber-500">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 sm:py-2.5">
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 text-center">
          <p className="flex items-center gap-2 text-sm sm:text-base font-semibold">
            <Megaphone className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
            <span>
              האתר עובר לכתובת חדשה
              <span className="hidden sm:inline">
                {' '}— יומן לעם ממשיך לפעול במסגרת{' '}
                <span className="whitespace-nowrap">גרסאות לעם</span>
              </span>
            </span>
          </p>
          <a
            href={NEW_SITE_URL}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-950 text-amber-50 text-sm font-bold hover:bg-amber-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-950 focus-visible:ring-offset-2 focus-visible:ring-offset-amber-400 transition-colors whitespace-nowrap"
          >
            מעבר לאתר החדש
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
