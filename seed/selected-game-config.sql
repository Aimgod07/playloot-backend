UPDATE app_config SET config_json=json_set(config_json,
 '$.screens.arcade.carousel.sources',json('["grogames"]'),
 '$.screens.arcade.carousel.selectedGameIds',json('[]'),
 '$.screens.arcade.grid.enabled',json('false'),
 '$.screens.arcade.groGames.enabled',json('true'),
 '$.screens.allGames.grid.groGamesLimit',0)
 WHERE id IN ('published','published:web','published:apk') AND json_valid(config_json);
UPDATE game_providers SET enabled=0;
