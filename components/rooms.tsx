'use client'
import { useEffect, useRef } from 'react'
import { director } from '@/lib/director'
import { store } from '@/lib/store'
import { Rise } from './rise'

/** The door that opens as you scroll, then the classroom behind it. */
export function Teachers() {
  const root = useRef<HTMLElement>(null)
  useEffect(
    () =>
      director.follow((d) => {
        if (root.current && d.world) d.world.door = Math.min(1, d.through(root.current) * 1.15)
      }),
    [],
  )
  return (
    <section className="tour teachers" id="for-teachers" data-view="4" ref={root}>
      <div className="pin">
        <div className="pin-in" data-fly>
          <div className="side left">
            <Rise text="Your experience deserves the right room." />
            <p className="lead">Whether you are beginning your teaching journey or looking for what comes next, Vineela helps you discover relevant opportunities and connect with schools across South India.</p>
            <a className="btn" href="#register" onClick={() => store.set({ side: 'teacher' })}>
              Register as teacher
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Schools() {
  return (
    <section className="tour schools" id="for-schools" data-view="5">
      <div className="pin">
        <div className="pin-in" data-fly>
          <div className="side right">
            <Rise text="Meet the teacher your students are waiting for." />
            <p className="lead">Share your teaching requirement with Vineela and connect with teachers who are ready to make a difference in your school community.</p>
            <a className="btn" href="#school-form">
              Post a vacancy
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
