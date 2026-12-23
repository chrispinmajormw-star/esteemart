"""Builds supabase/lms-starter-content.sql from the per-family content modules."""
import html, importlib, json, sys

OUT = sys.argv[1]
FAM = {m: importlib.import_module(m) for m in ['gis', 'rs', 'data', 'design', 'digital', 'drm', 'pro']}

# course -> (family, main software as named in the lessons)
COURSES = {
  'arcgis-pro-for-beginners-to-advanced': ('gis', 'ArcGIS Pro'),
  'arcgis-desktop-arcmap-10-8': ('gis', 'ArcMap 10.8'),
  'qgis-open-source-geographic-information-systems': ('gis', 'QGIS'),
  'introduction-to-geographic-information-systems-gis': ('gis', 'QGIS'),
  'professional-cartographic-design-and-map-production': ('gis', 'your GIS software (QGIS or ArcGIS Pro)'),
  'gps-data-collection-and-spatial-data-management': ('gis', 'QGIS'),
  'spatial-analysis-and-geoprocessing': ('gis', 'QGIS'),
  'web-mapping-and-interactive-gis-dashboards': ('gis', 'your web-mapping platform'),
  'introduction-to-web-mapping': ('gis', 'your web-mapping platform'),
  'gis-dashboard-design-and-development': ('gis', 'your dashboard platform'),
  'gis-applications-in-disaster-risk-management': ('gis', 'QGIS'),
  'flood-hazard-and-risk-mapping-using-gis': ('gis', 'QGIS'),
  'environmental-monitoring-using-gis-and-remote-sensing': ('gis', 'QGIS'),
  'land-use-planning-and-environmental-assessment-using-gis': ('gis', 'QGIS'),
  # 'advanced-microsoft-excel-and-dashboard-development' is left out on purpose:
  # the curriculum gives it the GIS outline, so GIS lessons would not fit it.
  'google-earth-engine-gee-for-beginners': ('rs', 'Google Earth Engine'),
  'advanced-google-earth-engine-and-satellite-image-analysis': ('rs', 'Google Earth Engine'),
  'remote-sensing-fundamentals-and-applications': ('rs', 'Google Earth Engine or QGIS'),
  'land-use-and-land-cover-classification': ('rs', 'Google Earth Engine'),
  'satellite-image-processing-using-landsat-and-sentinel-2': ('rs', 'Google Earth Engine or QGIS'),
  'vegetation-monitoring-and-change-detection': ('rs', 'Google Earth Engine'),
  'data-analysis-using-spss': ('data', 'SPSS'),
  'data-analysis-using-stata': ('data', 'Stata'),
  'microsoft-excel-for-data-analysis': ('data', 'Microsoft Excel'),
  'introduction-to-statistical-data-analysis': ('data', 'Excel or SPSS'),
  'research-data-management-and-analysis': ('data', 'Excel, SPSS or Stata'),
  'data-visualisation-and-reporting': ('data', 'Excel or Power BI'),
  'data-visualisation-and-infographic-design': ('data', 'Excel or Canva'),
  'adobe-illustrator-for-graphic-design': ('design', 'Adobe Illustrator'),
  'adobe-photoshop-for-beginners-to-advanced': ('design', 'Adobe Photoshop'),
  'adobe-indesign-for-professional-publication-design': ('design', 'Adobe InDesign'),
  'canva-for-digital-design-and-content-creation': ('design', 'Canva'),
  'logo-design-and-brand-identity-development': ('design', 'Adobe Illustrator'),
  'professional-report-and-document-design': ('design', 'Adobe InDesign or Microsoft Word'),
  'social-media-graphics-and-visual-communication': ('design', 'Canva'),
  'introduction-to-website-design-and-development': ('digital', 'your code editor (such as VS Code)'),
  'introduction-to-ui-ux-design-using-figma': ('digital', 'Figma'),
  'digital-solutions-for-ngos-and-development-organisations': ('digital', 'Figma or your chosen no-code tool'),
  'introduction-to-disaster-risk-management': ('drm', 'QGIS'),
  'digital-skills-for-university-students-and-graduates': ('pro', 'Microsoft Office or Google Workspace'),
  'career-development-and-professional-branding': ('pro', 'Microsoft Word and LinkedIn'),
  'introduction-to-photography-and-visual-storytelling': ('pro', 'your camera or phone and a photo editor'),
}

def lit(s):
    """dollar-quoted SQL literal"""
    tag = '$s$'
    assert tag not in s
    return tag + s + tag

def h(s):
    return html.escape(s, quote=False)

def blocks(entry):
    learn, body, points, example, task, check = entry
    text1 = ('<h3>What you will learn</h3><ul>' + ''.join(f'<li><p>{h(x)}</p></li>' for x in learn) + '</ul>'
             + '<h3>Key ideas</h3>' + ''.join(f'<p>{h(p)}</p>' for p in body.split('\n\n'))
             + '<ul>' + ''.join(f'<li><p>{h(x)}</p></li>' for x in points) + '</ul>')
    return [
        {'id': 'st-learn', 'type': 'text', 'html': text1},
        {'id': 'st-example', 'type': 'callout', 'tone': 'info', 'html': f'<p><strong>Example.</strong> {h(example)}</p>'},
        {'id': 'st-practice', 'type': 'exercise', 'title': 'Practice', 'html': f'<p>{h(task)}</p>'},
        {'id': 'st-check', 'type': 'text', 'html': '<h3>Check your understanding</h3><ol>' + ''.join(f'<li><p>{h(q)}</p></li>' for q in check) + '</ol>'},
    ]

def question(q):
    kind = q[0]
    if kind in ('single', 'multi'):
        _, prompt, opts, correct, expl = q
        ids = [f'o{i + 1}' for i in range(len(opts))]
        corr = [ids[correct]] if kind == 'single' else [ids[i] for i in correct]
        return kind, prompt, [{'id': i, 'text': t} for i, t in zip(ids, opts)], {'correct': corr}, expl, 1
    if kind == 'tf':
        _, prompt, val, expl = q
        return 'truefalse', prompt, [], {'correct': val}, expl, 1
    if kind == 'essay':
        _, prompt, guide = q
        return 'essay', prompt, [], {}, guide, 6
    raise ValueError(kind)

out = []
w = out.append
w("""-- =====================================================================
-- estemsol edu: starter content for the 42 courses
--
-- Fills every EMPTY lesson with a starter draft written from the Estemsol
-- Academy Master Curriculum (what you will learn, key ideas, an example,
-- a practice task and self-check questions), and every module quiz and
-- final examination that has NO questions with draft questions and
-- answers. Instructors then review, adapt, add their video and files,
-- and press "Mark as reviewed" (the blue dot in the course builder).
--
-- Safe to run more than once. It only touches courses that are still
-- drafts, and never overwrites a lesson or quiz an instructor has
-- already written. Run it after lms.sql, the curriculum files and
-- lms-phase3.sql, then run lms-phase4.sql last as always.
-- =====================================================================

drop table if exists _st_courses, _st_lessons, _st_questions;
create temp table _st_courses (course_id text primary key, tpl text, course_html text, tool_html text, short text, course_plain text, tool_plain text);
create temp table _st_lessons (tpl text, title text, blocks jsonb, primary key (tpl, title));
create temp table _st_questions (tpl text, quiz text, pos int, type text, prompt text, options jsonb, answer jsonb, explanation text, points numeric);
""")

w('insert into _st_courses values')
rows = []
for cid, (tpl, tool) in COURSES.items():
    short = cid.split('-for-')[0].split('-using-')[0].replace('-', '_')[:24].strip('_')
    js = lambda x: json.dumps(x, ensure_ascii=False)[1:-1]
    rows.append(f"  ({lit(cid)}, {lit(tpl)}, {lit('@@' + cid)}, {lit(js(h(tool)))}, {lit(short)}, {lit('@@' + cid)}, {lit(tool)})")
w(',\n'.join(rows) + ';')
# the course title comes from the courses table, so a renamed course reads correctly
w("""update _st_courses c set course_plain = co.title,
       course_html = replace(replace(replace(replace(co.title, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '\\"')
  from public.courses co where co.id = c.course_id;
delete from _st_courses where course_plain like '@@%';
""")

w('insert into _st_lessons values')
rows = []
for tpl, mod in FAM.items():
    for title, entry in mod.L.items():
        rows.append(f"  ({lit(tpl)}, {lit(title)}, {lit(json.dumps(blocks(entry), ensure_ascii=False))}::jsonb)")
w(',\n'.join(rows) + ';')

w('insert into _st_questions values')
rows = []
for tpl, mod in FAM.items():
    sets = [(f'Module {n} knowledge check', qs) for n, qs in sorted(mod.Q.items())] + [('Final examination', mod.EXAM)]
    for quiz, qs in sets:
        for pos, q in enumerate(qs):
            t, prompt, opts, ans, expl, pts = question(q)
            rows.append(f"  ({lit(tpl)}, {lit(quiz)}, {pos}, {lit(t)}, {lit(prompt)}, {lit(json.dumps(opts, ensure_ascii=False))}::jsonb, "
                        f"{lit(json.dumps(ans))}::jsonb, {lit(expl)}, {pts})")
w(',\n'.join(rows) + ';')

w(r"""
-- lessons: only empty ones, only in draft courses
update public.lms_items i
   set blocks = replace(replace(replace(l.blocks::text, '{course}', c.course_html), '{tool}', c.tool_html), '{course_short}', c.short)::jsonb,
       settings = coalesce(i.settings, '{}'::jsonb) || '{"starter": true}'::jsonb
  from _st_courses c, _st_lessons l, public.lms_courses lc
 where i.course_id = c.course_id and lc.course_id = c.course_id and lc.status = 'draft'
   and i.kind = 'lesson' and not i.archived
   and jsonb_array_length(coalesce(i.blocks, '[]'::jsonb)) = 0
   and l.tpl = c.tpl and regexp_replace(i.title, '^Lesson [0-9.]+:\s*', '') = l.title;

-- quizzes and final examinations: only those with no questions, only in draft courses
with targets as (
  select i.id, i.course_id, c.tpl, c.course_plain, c.tool_plain, i.title
    from public.lms_items i
    join _st_courses c on c.course_id = i.course_id
    join public.lms_courses lc on lc.course_id = i.course_id and lc.status = 'draft'
   where i.kind = 'quiz' and not i.archived
     and not exists (select 1 from public.lms_questions x where x.item_id = i.id)
), ins as (
  insert into public.lms_questions (course_id, item_id, type, prompt, options, answer, explanation, points, position)
  select t.course_id, t.id, q.type, replace(replace(q.prompt, '{tool}', t.tool_plain), '{course}', t.course_plain),
         q.options, q.answer, q.explanation, q.points, q.pos
    from targets t join _st_questions q on q.tpl = t.tpl and q.quiz = t.title
  returning item_id
)
update public.lms_items i set settings = coalesce(i.settings, '{}'::jsonb) || '{"starter": true}'::jsonb
 where i.id in (select distinct item_id from ins);

-- what was filled
select c.course_plain as course,
       count(*) filter (where i.kind = 'lesson' and coalesce((i.settings ->> 'starter')::boolean, false)) as starter_lessons,
       count(*) filter (where i.kind = 'quiz' and coalesce((i.settings ->> 'starter')::boolean, false)) as starter_quizzes
  from _st_courses c join public.lms_items i on i.course_id = c.course_id and not i.archived
 group by 1 order by 1;

drop table if exists _st_courses, _st_lessons, _st_questions;
""")
open(OUT, 'w').write('\n'.join(out))
print('wrote', OUT)
