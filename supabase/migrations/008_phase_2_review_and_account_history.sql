-- Review insertion must not allow provider owners to rate their own business.
drop policy if exists "Usuarios autenticados publican reseñas" on public.reviews;
create policy "Usuarios autenticados publican reseñas"
  on public.reviews for insert to authenticated
  with check (
    auth.uid() = author_id
    and exists (
      select 1
      from public.providers p
      where p.id = reviews.provider_id
        and p.owner_id <> auth.uid()
    )
  );

create index if not exists b2b_quotes_requester_created_idx
  on public.b2b_quotes(requester_id, created_at desc)
  where requester_id is not null;
