
// eslint-disable-next-line react-refresh/only-export-components
export const LITERARY_MOODS = [
  { id: 'All', label: 'All', matchCategories: [] },
  { id: 'Classics', label: 'Classics', matchCategories: ['Russian Classics', 'Gothic & Victorian', 'Slow Reading'] },
  { id: 'Gothic Fiction', label: 'Gothic Fiction', matchCategories: ['Gothic & Victorian', 'Gothic'] },
  { id: 'Philosophy', label: 'Philosophy', matchCategories: ['Nocturnal Philosophy', 'Philosophy'] },
  { id: 'Poetry', label: 'Poetry', matchCategories: ['Romantic Poetry', 'Poetry'] },
  { id: 'Mystery', label: 'Mystery', matchCategories: ['Gothic & Victorian', 'Mystery'] },
  { id: 'Romance', label: 'Romance', matchCategories: ['Romantic Poetry', 'Romance'] },
  { id: 'Fantasy', label: 'Fantasy', matchCategories: ['Sci-Fi', 'Fantasy', 'Gothic & Victorian'] },
  { id: 'Psychology', label: 'Psychology', matchCategories: ['Russian Classics', 'Nocturnal Philosophy'] },
  { id: 'Historical Fiction', label: 'Historical Fiction', matchCategories: ['Russian Classics', 'Historical'] },
  { id: 'Slow Reading', label: 'Slow Reading', matchCategories: ['Slow Reading'] },
];

const LiteraryMoodPills = ({ selectedMood = 'All', onSelectMood }) => {
  return (
    <div className="w-full overflow-x-auto pb-2 scrollbar-none">
      <div className="flex items-center gap-2 min-w-max py-0.5 px-0.5">
        {LITERARY_MOODS.map((mood, idx) => {
          const isActive = selectedMood === mood.id;
          return (
            <button
              key={mood.id}
              type="button"
              style={{ '--stagger-index': idx }}
              onClick={() => onSelectMood(mood.id)}
              className={`anim-cascade-in anim-spring-press px-4 py-1.5 rounded-full text-xs font-sans transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'anim-wax-halo bg-gradient-to-r from-[#8F1738] to-[#570D25] text-[#FAF6EE] ring-1 ring-[#C6A36A]/60 font-semibold shadow-sm'
                  : 'bg-[#FFFDF9] text-[#5C4A42] hover:text-[#8F1738] hover:bg-[#F3EBDD] border border-[#E5D7C2] hover:border-[#C6A36A]/70 font-medium'
              }`}
            >
              {mood.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default LiteraryMoodPills;
