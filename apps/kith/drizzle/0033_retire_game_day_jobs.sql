-- Game days are retired (phase 11): no code runs their jobs any more. Any
-- still queued are cancelled, so the drain never meets a kind it doesn't
-- know, and a leftover day's session never posts, reminds or projects.
UPDATE `jobs` SET `state` = 'cancelled'
WHERE `state` IN ('pending', 'claimed', 'failed')
  AND (
    `kind` IN ('gameday.announce', 'game-day.post-signup', 'game-day.promoted', 'game-day.lock', 'game-day.cancelled')
    OR json_extract(`payload`, '$.sessionId') IN (SELECT `id` FROM `sessions` WHERE `game_day_id` IS NOT NULL)
    -- A poll that finds a game day its date, or moves one of its sessions.
    OR json_extract(`payload`, '$.pollId') IN (
      SELECT `id` FROM `date_polls`
      WHERE `target_session_id` IN (SELECT `id` FROM `sessions` WHERE `game_day_id` IS NOT NULL)
         OR (`campaign_id` IS NULL AND `target_session_id` IS NULL)
    )
    -- Interest claimed on a game day.
    OR json_extract(`payload`, '$.claimId') IN (SELECT `id` FROM `interest_claims` WHERE `target_type` = 'game_day')
  );
