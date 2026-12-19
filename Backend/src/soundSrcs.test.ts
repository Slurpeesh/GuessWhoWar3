import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { getAudioFiles } from './soundsSrcs'

const directories: string[] = []
afterEach(async () => {
  await Promise.all(directories.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function directory() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'guesswho-audio-'))
  directories.push(dir)
  return dir
}

describe('audio catalog', () => {
  it('finds AAC files at any depth, ignores other extensions and returns relative paths', async () => {
    const dir = await directory()
    await mkdir(path.join(dir, 'nested', 'deep'), { recursive: true })
    for (const file of ['Footman1.aac', 'nested/Grunt2.AAC', 'nested/deep/Archer3.aAc', 'notes.txt', 'nested/audio.mp3', 'fake.aac.txt']) {
      await writeFile(path.join(dir, file), '')
    }
    expect((await getAudioFiles(dir)).sort()).toEqual([
      'Footman1.aac', path.join('nested', 'Grunt2.AAC'), path.join('nested', 'deep', 'Archer3.aAc'),
    ].sort())
  })

  it('does not mistake directories ending in .aac for sound files', async () => {
    const dir = await directory()
    await mkdir(path.join(dir, 'folder.aac'))
    await writeFile(path.join(dir, 'folder.aac', 'Grunt1.aac'), '')
    expect(await getAudioFiles(dir)).toEqual([path.join('folder.aac', 'Grunt1.aac')])
  })

  it('returns an empty catalog for an empty directory', async () => {
    expect(await getAudioFiles(await directory())).toEqual([])
  })

  it('propagates a missing-directory error', async () => {
    const dir = await directory()
    await expect(getAudioFiles(path.join(dir, 'missing'))).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('propagates read failures rather than returning an incomplete catalog', async () => {
    const error = Object.assign(new Error('Access denied'), { code: 'EACCES' })
    vi.spyOn(fs.promises, 'readdir').mockRejectedValueOnce(error)
    await expect(getAudioFiles('/unreadable')).rejects.toBe(error)
  })
})
