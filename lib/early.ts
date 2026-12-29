/** Runs before the first paint. Motion only hides things when scripts can bring them back. */
export const EARLY = "(function(c){c.add('js');var on;try{on=localStorage.getItem('motion')==='on'}catch(e){}if(!on&&matchMedia('(prefers-reduced-motion: reduce)').matches)c.add('calm')})(document.documentElement.classList)"
