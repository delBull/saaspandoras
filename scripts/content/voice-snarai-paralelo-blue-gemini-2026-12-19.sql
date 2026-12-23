-- Camino paralelo dual · 18 piezas azules (PB01–PB18) re-voz con Gemini TTS
-- Generado por snarai-studio/scripts/build_update_sql_blue_gemini.py
-- Voz Gemini: gemini-3.8-flash-tts · es-419-podcaster-2 (antes Kokoro sn_oficial).
-- No toca approved/status/scheduled_at ni las piezas PA*.
begin;

-- Par 1 · PB01 · El punto de partida
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb01-final-cF7beK9m9Pdad51yto4YY36ylblZ5f.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb01-cover-WyiNuPFsmW2nrPtisuSJDDElaKLnSB.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb01-cover-WyiNuPFsmW2nrPtisuSJDDElaKLnSB.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB01' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB01';

-- Par 2 · PB02 · Antes de la obra, esto ya existe
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb02-final-gPp6FDfXHj1D72FxHTs4BfU7SSBSLc.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb02-cover-dyO3xOSOtMFxrwNfzPFLNjuwjZhZaz.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb02-cover-dyO3xOSOtMFxrwNfzPFLNjuwjZhZaz.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB02' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB02';

-- Par 3 · PB03 · No es permanente
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb03-final-wfQhFp1F5owwotjQzWkBUXcaoFUmFb.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb03-cover-TSNCL5GSsWL2x0onjuGUpjVOb4lju6.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb03-cover-TSNCL5GSsWL2x0onjuGUpjVOb4lju6.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB03' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB03';

-- Par 4 · PB04 · Qué se gana al entrar primero
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb04-final-nkqs2Nposas60ISo4KQyPij7p0mqba.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb04-cover-g6VWUIHeVloFYmtYknyvOXHqyp81fI.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb04-cover-g6VWUIHeVloFYmtYknyvOXHqyp81fI.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB04' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB04';

-- Par 5 · PB05 · Qué sigue: Etapa Estratégica
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb05-final-XRQxEy86m0kehSF2q2Bh9bQ5VcSLyv.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb05-cover-F52zP9w5hp4d0dCl61dhSYARSKYaHT.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb05-cover-F52zP9w5hp4d0dCl61dhSYARSKYaHT.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB05' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB05';

-- Par 6 · PB06 · Después: Etapa Pública
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb06-final-wQWsQDBpcWDLRqjixe0mZY5zcHUjrl.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb06-cover-IIWoB0bwnrN3FHvLqsSpfYG6Vw7amX.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb06-cover-IIWoB0bwnrN3FHvLqsSpfYG6Vw7amX.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB06' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB06';

-- Par 7 · PB07 · Cómo se lee un proyecto por etapas
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb07-final-F6tLruo3IqAuisBXkzOFjKiaWTjZ73.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb07-cover-MCIDOx9S3sVoCqQXa0dAZcv6MmlLIv.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb07-cover-MCIDOx9S3sVoCqQXa0dAZcv6MmlLIv.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB07' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB07';

-- Par 8 · PB08 · Decidir con el expediente a la vista
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb08-final-k8ojyk3pYBi7axPc08WNyAa5pegLlM.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb08-cover-XCMLyUqBNe4Zfp3crj0yPdQsyRL0Jo.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb08-cover-XCMLyUqBNe4Zfp3crj0yPdQsyRL0Jo.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB08' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB08';

-- Par 9 · PB09 · Lo que se revisa antes de firmar
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb09-final-WhVaQx4Umfuda5ns9UgfdQa2X19Toh.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb09-cover-DuHHp9G6tsxIVVFWLedq8O5bPTkaNY.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb09-cover-DuHHp9G6tsxIVVFWLedq8O5bPTkaNY.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB09' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB09';

-- Par 10 · PB10 · Quién decide qué en el proyecto
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb10-final-qzUPOrPKIJYqJ217G7mQ6EU5oxCZ98.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb10-cover-0drH29xfkXj5VG78yh1uA80J13bCHV.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb10-cover-0drH29xfkXj5VG78yh1uA80J13bCHV.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB10' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB10';

-- Par 11 · PB11 · El entorno también se documenta
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb11-final-fpsIEdyTj1eKc1oGWMuXdiLx4iLsnX.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb11-cover-I9kncGDbPjccQiaP94esMUr62CB7mb.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb11-cover-I9kncGDbPjccQiaP94esMUr62CB7mb.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB11' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB11';

-- Par 12 · PB12 · Cómo se reporta el avance
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb12-final-VYIHBJnwC5zy7Lc4PjX8qyFWaUeRWu.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb12-cover-2OHTMglhPpvjj8oYclNnukxsJSsdqw.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb12-cover-2OHTMglhPpvjj8oYclNnukxsJSsdqw.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB12' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB12';

-- Par 13 · PB13 · Los niveles, por nombre
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb13-final-sMi3OpbsSb3SUzEsg26Sbo9PAGzVJq.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb13-cover-EmDHZF8wE8q2buA4qKP9gTDzaXNCSu.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb13-cover-EmDHZF8wE8q2buA4qKP9gTDzaXNCSu.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB13' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB13';

-- Par 14 · PB14 · Cómo se entra: el proceso completo
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb14-final-FYgGF8JhLwb4NdrJDdHllHjr4dINSn.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb14-cover-RmEIqP26Qr46fmEpppwbUj8jDltt6K.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb14-cover-RmEIqP26Qr46fmEpppwbUj8jDltt6K.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB14' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB14';

-- Par 15 · PB15 · Qué cambia cuando la etapa avanza
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb15-final-Q06UPMOPtx5L9DtMKsiSRUZb03Or4K.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb15-cover-aQ1ISSyDx6aFSFOzRiB5ZY9Ncu2bj7.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb15-cover-aQ1ISSyDx6aFSFOzRiB5ZY9Ncu2bj7.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB15' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB15';

-- Par 16 · PB16 · La decisión se toma por escrito
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb16-final-wA2HBn8wDmgKpxb8J73KbM5QMFNXvr.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb16-cover-ei6xPdxdAGf2bETU0eQMxVUAxSNjt1.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb16-cover-ei6xPdxdAGf2bETU0eQMxVUAxSNjt1.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB16' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB16';

-- Par 17 · PB17 · El expediente se lee completo
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb17-final-6WuzlXlSsT73UjPb67us6S199n4Fgm.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb17-cover-B7JjjkjY6aVc4RQLpqU8qUzeE5y1pE.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb17-cover-B7JjjkjY6aVc4RQLpqU8qUzeE5y1pE.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB17' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB17';

-- Par 18 · PB18 · El cierre de la etapa fundadora
update content_publications
set media_urls = '[{"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb18-final-zs7Pkp8KIknZFSgdCNiPcepLq3UHHA.mp4", "type": "video"}, {"url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb18-cover-AxXGMDMFMmNs4nz8aMv3QDQ4UM68Kz.png", "type": "cover"}]'::jsonb,
    cover_url = 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-gemini/pb18-cover-AxXGMDMFMmNs4nz8aMv3QDQ4UM68Kz.png',
    updated_at = now()
where canonical_org_id = 'snarai' and series = 'PB18' and status = 'pending';
update content_calendar_items
set publish_config = jsonb_set(publish_config, '{style,voice}', '"gemini-es-419-podcaster-2"'::jsonb),
    updated_at = now()
where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB18';

commit;
