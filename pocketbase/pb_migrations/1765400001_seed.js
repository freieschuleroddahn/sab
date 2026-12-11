/// <reference path="../pb_data/types.d.ts" />
// Made-up sample data for the local dev instance only (never run against production):
// a superuser for the admin UI, a demo student, subjects with topics, competences and
// files, and some progress of the demo student. See pocketbase/README.md for the logins.
migrate((app) => {
	const seedDir = $os.getenv('SAB_SEED_DIR') || 'pocketbase/seed-files';

	const create = (collectionName, data, files) => {
		const record = new Record(app.findCollectionByNameOrId(collectionName));
		for (const [key, value] of Object.entries(data)) record.set(key, value);
		for (const [key, name] of Object.entries(files || {})) {
			record.set(key, $filesystem.fileFromPath(`${seedDir}/${name}`));
		}
		app.save(record);
		return record;
	};

	const admin = new Record(app.findCollectionByNameOrId('_superusers'));
	admin.set('email', 'admin@sab.local');
	admin.setPassword('admin12345');
	app.save(admin);

	const demo = new Record(app.findCollectionByNameOrId('users'));
	demo.set('username', 'demo');
	demo.set('email', 'demo@sab.local');
	demo.set('name', 'Demo Schüler*in');
	demo.set('theme_color_hue', '200');
	demo.set('verified', true);
	demo.setPassword('demo12345');
	app.save(demo);

	// Created in reverse so the newest ("-created") comes first in the menu.
	const mint = create('fachbereiche', { name: 'Mathematik & Naturwissenschaften', slug: 'mint' });
	const sprachen = create('fachbereiche', { name: 'Sprachen', slug: 'sprachen' });

	const subjects = [
		{
			bereich: sprachen,
			name: 'Englisch',
			slug: 'englisch',
			beschreibung: '<p>Hören, Sprechen, Lesen und Schreiben auf Englisch.</p>',
			themen: [
				{ name: 'My daily routine', kompetenzen: ['Ich kann meinen Tagesablauf beschreiben.', 'Ich kann die Uhrzeit auf Englisch sagen.'] },
				{ name: 'Simple past', kompetenzen: ['Ich kann regelmäßige Verben ins simple past setzen.', 'Ich kann von meinem Wochenende erzählen.'] }
			]
		},
		{
			bereich: sprachen,
			name: 'Deutsch',
			slug: 'deutsch',
			beschreibung: '<p>Lesen, Schreiben und Sprechen in der Erstsprache.</p>',
			themen: [
				{ name: 'Wortarten', kompetenzen: ['Ich erkenne Nomen, Verben und Adjektive.', 'Ich kann Verben konjugieren.'] },
				{ name: 'Texte schreiben', kompetenzen: ['Ich kann eine Geschichte mit Einleitung, Hauptteil und Schluss schreiben.', 'Ich kann einen Brief schreiben.'] }
			]
		},
		{
			bereich: mint,
			name: 'Biologie',
			slug: 'biologie',
			beschreibung: '<p>Lebewesen, Pflanzen und der menschliche Körper.</p>',
			themen: [
				{ name: 'Pflanzen', kompetenzen: ['Ich kann die Teile einer Pflanze benennen.', 'Ich kann erklären, was eine Pflanze zum Wachsen braucht.'] }
			]
		},
		{
			bereich: mint,
			name: 'Mathematik',
			slug: 'mathematik',
			beschreibung: '<p>Zahlen, Rechnen, Geometrie und Gleichungen.</p>',
			themen: [
				{
					name: 'Brüche',
					kompetenzen: ['Ich kann Brüche als Teile eines Ganzen darstellen.', 'Ich kann gleichnamige Brüche addieren.', 'Ich kann Brüche kürzen und erweitern.'],
					dateien: { 0: [{ name: 'Brüche an der Pizza', beschreibung: '<p>Ein Bild zum Einstieg.</p>', file: 'bruchrechnen.svg' }] }
				},
				{
					name: 'Gleichungen',
					kompetenzen: ['Ich kann einfache Gleichungen lösen.', 'Ich kann eine Probe machen.'],
					dateien: { 0: [{ name: 'Arbeitsblatt Gleichungen', beschreibung: '<p>Drei Aufgaben zum Üben.</p>', file: 'gleichungen.pdf' }] }
				}
			]
		}
	];

	// Progress of the demo student: competence name -> value on the 0–1000 slider.
	const progress = {
		'Ich kann Brüche als Teile eines Ganzen darstellen.': 950,
		'Ich kann gleichnamige Brüche addieren.': 500,
		'Ich kann Brüche kürzen und erweitern.': 80,
		'Ich kann einfache Gleichungen lösen.': 600,
		'Ich kann meinen Tagesablauf beschreiben.': 900
	};

	for (const s of subjects) {
		const fach = create('faecher', { name: s.name, slug: s.slug, beschreibung: s.beschreibung, fachbereich: s.bereich.id });
		for (const t of s.themen) {
			const thema = create('themen', { name: t.name, fach: fach.id });
			t.kompetenzen.forEach((name, i) => {
				const kompetenz = create('kompetenzen', { name, thema: thema.id });
				for (const d of (t.dateien && t.dateien[i]) || []) {
					create('dateien', { name: d.name, beschreibung: d.beschreibung, kompetenz: kompetenz.id }, { file: d.file });
				}
				if (progress[name] !== undefined) {
					create('user_kompetenz', { user: demo.id, kompetenz: kompetenz.id, wert: progress[name], note: '' });
				}
			});
		}
	}

	const mathe = app.findFirstRecordByData('faecher', 'slug', 'mathematik');
	create('eigene_kompetenzen', {
		name: 'Ich kann Brüche im Alltag finden.',
		beschreibung: '<p>Eine eigene Kompetenz der Demo-Schüler*in.</p>',
		user: demo.id,
		fach: mathe.id,
		wert: 300
	});
}, (app) => {
	// Seed data is not removed again; delete .pocketbase/pb_data to start fresh.
});
