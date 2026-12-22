const LoadingSpinner = ({ message = 'Loading...' }) => {
  return (
    <div className="flex flex-col items-center justify-center py-16">
      <div className="relative">
        <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200"></div>
        <div className="absolute top-0 left-0 w-16 h-16 rounded-2xl border-2 border-transparent border-t-blue-500 border-r-purple-500 animate-spin"></div>
      </div>
      <p className="mt-6 text-slate-500 font-medium">{message}</p>
    </div>
  );
};

export default LoadingSpinner;