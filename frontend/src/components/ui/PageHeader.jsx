function PageHeader({ title, description }) {
  return (
    <header className="mb-6">
      <h1 className="text-xl font-semibold tracking-tight text-stone-900">
        {title}
      </h1>
      {description && (
        <p className="mt-1 text-sm text-stone-500">{description}</p>
      )}
    </header>
  );
}

export default PageHeader;
