'use strict';

const path = require('path');
const fs = require('fs');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegStatic = require('ffmpeg-static');
const logger = require('../../utils/logger');

// Set ffmpeg binary path
ffmpeg.setFfmpegPath(ffmpegStatic);

function secondsToSRTTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds - Math.floor(seconds)) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function generateSRT(manifest, srtPath) {
  const lines = [];
  let index = 1;

  for (const shot of manifest.shots) {
    for (const sub of shot.subtitles) {
      lines.push(String(index));
      lines.push(`${secondsToSRTTime(sub.startTime)} --> ${secondsToSRTTime(sub.endTime)}`);
      lines.push(sub.text);
      lines.push('');
      index++;
    }
  }

  fs.writeFileSync(srtPath, lines.join('\n'), 'utf8');
  logger.info(`SRT subtitle file written: ${srtPath}`);
}

function runFFmpeg(command) {
  return new Promise((resolve, reject) => {
    command
      .on('start', (cmdLine) => logger.info(`FFmpeg started: ${cmdLine.slice(0, 120)}...`))
      .on('progress', (progress) => {
        if (progress.percent) {
          process.stdout.write(`\r    FFmpeg progress: ${Math.round(progress.percent)}%`);
        }
      })
      .on('end', () => {
        process.stdout.write('\n');
        resolve();
      })
      .on('error', (err, stdout, stderr) => {
        process.stdout.write('\n');
        reject(new Error(`FFmpeg error: ${err.message}\nStderr: ${stderr}`));
      })
      .run();
  });
}

async function trimClip(videoPath, trimDuration, outputPath) {
  return new Promise((resolve, reject) => {
    ffmpeg(videoPath)
      .setDuration(trimDuration)
      .videoCodec('libx264')
      .audioCodec('aac')
      .output(outputPath)
      .on('end', resolve)
      .on('error', reject)
      .run();
  });
}

async function assembleEpisode(manifest, outputPath) {
  const tempDir = path.join(path.dirname(outputPath), 'temp_assembly');
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

  logger.info(`Assembling ${manifest.shots.length} shots for ${manifest.episodeId}...`);

  // Step 1: Trim each video clip
  const trimmedPaths = [];
  for (let i = 0; i < manifest.shots.length; i++) {
    const shot = manifest.shots[i];
    const shotNum = String(i + 1).padStart(2, '0');
    const trimmedPath = path.join(tempDir, `shot_${shotNum}_trimmed.mp4`);

    if (!fs.existsSync(trimmedPath)) {
      if (!shot.videoPath || !fs.existsSync(shot.videoPath)) {
        // Create a black placeholder if video is missing
        logger.warn(`Video not found for ${shot.shotId}, creating black placeholder...`);
        await new Promise((resolve, reject) => {
          ffmpeg()
            .input(`color=black:s=1080x1920:r=24`)
            .inputOptions(['-f lavfi'])
            .setDuration(shot.trimDuration)
            .videoCodec('libx264')
            .audioCodec('aac')
            .outputOptions(['-ar 44100', '-ac 2'])
            .output(trimmedPath)
            .on('end', resolve)
            .on('error', reject)
            .run();
        });
      } else {
        process.stdout.write(`\r    Trimming shot ${i + 1}/${manifest.shots.length}...`);
        await new Promise((resolve, reject) => {
          ffmpeg(shot.videoPath)
            .setDuration(shot.trimDuration)
            .videoCodec('libx264')
            .outputOptions([
              '-vf scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2',
              '-r 24',
            ])
            .audioCodec('aac')
            .outputOptions(['-ar 44100', '-ac 2'])
            .output(trimmedPath)
            .on('end', resolve)
            .on('error', reject)
            .run();
        });
      }
    }
    trimmedPaths.push({ trimmedPath, shot });
  }
  process.stdout.write('\n');

  // Step 2: Create concat list file
  const concatListPath = path.join(tempDir, 'concat_list.txt');
  const concatLines = trimmedPaths.map(({ trimmedPath }) => `file '${trimmedPath.replace(/\\/g, '/')}'`);
  fs.writeFileSync(concatListPath, concatLines.join('\n'), 'utf8');

  // Step 3: Concatenate all trimmed clips
  const concatenatedPath = path.join(tempDir, 'concatenated.mp4');
  if (!fs.existsSync(concatenatedPath)) {
    logger.info('Concatenating video clips...');
    await new Promise((resolve, reject) => {
      ffmpeg()
        .input(concatListPath)
        .inputOptions(['-f concat', '-safe 0'])
        .videoCodec('libx264')
        .audioCodec('aac')
        .output(concatenatedPath)
        .on('end', resolve)
        .on('error', reject)
        .run();
    });
  }

  // Step 4: Build audio track with voice overlays
  const audioPath = path.join(tempDir, 'final_audio.aac');

  // Collect all voice lines with their absolute timestamps
  const allVoiceLines = [];
  for (const shot of manifest.shots) {
    for (const voiceLine of shot.voiceLines) {
      if (voiceLine.audioPath && fs.existsSync(voiceLine.audioPath)) {
        allVoiceLines.push({
          audioPath: voiceLine.audioPath,
          absoluteOffset: shot.startTime + voiceLine.offsetWithinShot,
        });
      }
    }
  }

  if (allVoiceLines.length > 0) {
    logger.info(`Mixing ${allVoiceLines.length} voice lines into audio track...`);

    // Build FFmpeg filter_complex for audio mixing
    // Generate silence base track + delay + mix each voice file
    const totalDuration = manifest.totalDuration;

    // Build inputs and filter_complex
    let filterInputs = '';
    const inputArgs = [];

    // Silence base
    inputArgs.push('-f', 'lavfi', '-i', `anullsrc=r=44100:cl=stereo`);
    filterInputs += `[0:a]atrim=duration=${totalDuration}[base];`;

    for (let vi = 0; vi < allVoiceLines.length; vi++) {
      inputArgs.push('-i', allVoiceLines[vi].audioPath);
    }

    // Build adelay filters and mix
    const mixInputs = ['[base]'];
    for (let vi = 0; vi < allVoiceLines.length; vi++) {
      const delayMs = Math.round(allVoiceLines[vi].absoluteOffset * 1000);
      filterInputs += `[${vi + 1}:a]adelay=${delayMs}|${delayMs}[v${vi}];`;
      mixInputs.push(`[v${vi}]`);
    }

    filterInputs += `${mixInputs.join('')}amix=inputs=${mixInputs.length}:normalize=0[aout]`;

    await new Promise((resolve, reject) => {
      const cmd = ffmpeg();
      cmd.input(`anullsrc=r=44100:cl=stereo`).inputOptions(['-f lavfi']);

      for (const vl of allVoiceLines) {
        cmd.input(vl.audioPath);
      }

      const delayFilters = allVoiceLines
        .map((vl, vi) => {
          const delayMs = Math.round(vl.absoluteOffset * 1000);
          return `[${vi + 1}:a]adelay=${delayMs}|${delayMs}[v${vi}]`;
        })
        .join(';');

      const mixInputLabels = ['[base]', ...allVoiceLines.map((_, vi) => `[v${vi}]`)];
      const mixFilter = `[0:a]atrim=duration=${totalDuration}[base];${delayFilters};${mixInputLabels.join('')}amix=inputs=${mixInputLabels.length}:normalize=0[aout]`;

      cmd
        .complexFilter(mixFilter)
        .outputOptions(['-map [aout]', '-ac 2', '-ar 44100'])
        .output(audioPath)
        .on('end', resolve)
        .on('error', reject)
        .run();
    });
  }

  // Step 5: Generate SRT subtitle file
  const srtPath = path.join(tempDir, 'subtitles.srt');
  generateSRT(manifest, srtPath);

  // Step 6: Combine video + audio + burn subtitles → final output
  logger.info('Combining video, audio, and subtitles into final output...');

  const hasVoice = allVoiceLines.length > 0 && fs.existsSync(audioPath);
  const hasSubs = fs.existsSync(srtPath);

  // Escape srt path for ffmpeg filter (Windows paths need special handling)
  const escapedSrtPath = srtPath.replace(/\\/g, '/').replace(/:/g, '\\:');

  await new Promise((resolve, reject) => {
    let cmd = ffmpeg(concatenatedPath);

    if (hasVoice) {
      cmd = cmd.input(audioPath);
    }

    const videoFilters = [];
    if (hasSubs) {
      // subtitles filter for burned-in captions
      videoFilters.push(`subtitles='${escapedSrtPath}':force_style='FontSize=18,PrimaryColour=&HFFFFFF,OutlineColour=&H000000,Outline=2,Bold=1,Alignment=2'`);
    }

    if (videoFilters.length > 0) {
      cmd = cmd.videoFilters(videoFilters);
    }

    cmd
      .videoCodec('libx264')
      .audioCodec('aac')
      .outputOptions([
        '-s 1080x1920',
        '-r 24',
        '-crf 23',
        '-preset fast',
        '-ar 44100',
        '-ac 2',
        '-movflags +faststart',
      ]);

    if (hasVoice) {
      cmd = cmd.outputOptions(['-map 0:v', '-map 1:a']);
    }

    cmd
      .output(outputPath)
      .on('end', resolve)
      .on('error', (err, stdout, stderr) => {
        logger.warn(`FFmpeg assembly error: ${err.message}`);
        // Try without subtitles if subtitle burning fails
        ffmpeg(concatenatedPath)
          .videoCodec('libx264')
          .audioCodec('aac')
          .outputOptions([
            '-s 1080x1920',
            '-r 24',
            '-crf 23',
            '-preset fast',
            '-ar 44100',
            '-ac 2',
            '-movflags +faststart',
          ])
          .output(outputPath)
          .on('end', resolve)
          .on('error', reject)
          .run();
      })
      .run();
  });

  // Cleanup temp files
  try {
    for (const { trimmedPath } of trimmedPaths) {
      if (fs.existsSync(trimmedPath)) fs.unlinkSync(trimmedPath);
    }
    if (fs.existsSync(concatListPath)) fs.unlinkSync(concatListPath);
    if (fs.existsSync(concatenatedPath)) fs.unlinkSync(concatenatedPath);
    if (fs.existsSync(audioPath)) fs.unlinkSync(audioPath);
    if (fs.existsSync(tempDir) && fs.readdirSync(tempDir).length === 0) {
      fs.rmdirSync(tempDir);
    }
  } catch (cleanupErr) {
    logger.warn(`Cleanup warning: ${cleanupErr.message}`);
  }

  logger.success(`Episode assembled: ${outputPath}`);
  return outputPath;
}

module.exports = { assembleEpisode, generateSRT };
