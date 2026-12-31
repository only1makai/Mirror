-- 0021_look_tab_words.sql
--
-- The brow tip in the routine points to "the Brows and lashes card above".
-- That card now has its own tab, Your look, so the tip says where it went.
-- Only words change. Run it after 0012. The app works without it, and
-- re-running 0012 undoes it, so run this again after that.

update reference_routine_steps
set body = replace(
  body,
  'There’s more on the Brows and lashes card above.',
  'There’s more on Your look, under Brows and lashes.'
)
where id = 'skin_all_brows';
